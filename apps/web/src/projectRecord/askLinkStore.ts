import {
  ASK_REPLY_JOB,
  recordLoopSchema,
  RECORD_LIMITS,
  type ProjectReference,
  type RecordAskDraft,
  type RecordAskDrafted,
  type RecordProject,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import { authorize, RecordRuleBroken, sha256, type ActorGrant } from "./core";
import {
  child,
  loadProject,
  RECORD_COLLECTIONS,
  recordEvents,
  systemGrant,
} from "./store";

import {
  BuildConflict,
  BuildForbidden,
  BuildInvalid,
} from "@/lib/operationErrors";
import { askStore, executeAsk } from "@/projectAsks/service";
import { requireProjectAccess } from "@/projects/authority";
import { addDays, calendarDay } from "@/time/buffaloDate";

/**
 * Asks from the record. An open item only someone outside can unblock
 * becomes a draft in the one Ask system, on the project's page; a person
 * reads it over and publishes it there, in person. A reply that comes back
 * lands on the record as work handed to the ask's owner.
 */

/** How long a drafted ask stays open once published, unless its owner changes it. */
const ASK_DAYS = 30;
/** Where the record writes on an ask so a reply finds its way back. */
const SOURCE_PREFIX = "record:";

function askIdFor(projectId: string, loopId: string): string {
  return `ra${sha256(`${projectId}\n${loopId}`).slice(0, 30)}`;
}

/** The ask system's errors in the record's terms. */
function asRecordRule(error: Error): never {
  if (error instanceof BuildInvalid) {
    throw new RecordRuleBroken(
      "invalid",
      error.message || "That can't be asked",
    );
  }
  if (error instanceof BuildConflict) {
    throw new RecordRuleBroken(
      "conflict",
      error.message || "It changed; try again",
    );
  }
  if (error instanceof BuildForbidden) {
    throw new RecordRuleBroken(
      "forbidden",
      "Only the person whose page carries this project can ask on it",
    );
  }
  throw error;
}

/**
 * The page an ask lives on: the Work Project this record project came from,
 * kept under the asking person's own account. A record id carries the legacy
 * id, with six characters of its owner's hash when two owners shared it.
 */
async function pageFor(
  db: Firestore,
  project: RecordProject,
  uid: string,
): Promise<ProjectReference | null> {
  const candidates = [project.id];
  const suffix = sha256(uid).slice(0, 6);
  if (project.id.endsWith(suffix) && project.id.length > suffix.length) {
    candidates.push(project.id.slice(0, -suffix.length));
  }
  for (const projectId of candidates) {
    const reference = { ownerId: uid, projectId };
    const found = await db
      .runTransaction((tx) =>
        requireProjectAccess(tx, reference, uid, "owner", db),
      )
      .then(() => true)
      .catch(() => false);
    if (found) {
      return reference;
    }
  }
  return null;
}

/** Draft an ask for help from one open item. Agents only draft; a person publishes. */
export async function draftRecordAsk(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  input: RecordAskDraft,
  now: Date,
): Promise<RecordAskDrafted> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "record");
  if (project.status !== "active") {
    throw new RecordRuleBroken(
      "conflict",
      "Only an active project asks for help",
    );
  }
  const snap = await child(
    db,
    projectId,
    RECORD_COLLECTIONS.loops,
    input.loopId,
  ).get();
  const loop = recordLoopSchema.safeParse(snap.data()).data;
  if (!loop || loop.state === "closed") {
    throw new RecordRuleBroken("not-found", "That item is closed or gone");
  }
  if (
    loop.kind !== "task" &&
    loop.kind !== "question" &&
    loop.kind !== "finding"
  ) {
    throw new RecordRuleBroken(
      "invalid",
      "Ask for help on open work or a question",
    );
  }
  const uid = grant.principalId;
  const page = await pageFor(db, project, uid);
  if (!page) {
    throw new RecordRuleBroken(
      "invalid",
      "Asks live on a project's page under your own account, and this project has none there yet",
    );
  }
  const askId = askIdFor(projectId, loop.id);
  const title = (input.title ?? loop.title).slice(0, 160);
  const existing = await askStore.get(askId);
  // Already published or answered: drafting again changes nothing.
  if (existing && existing.publication !== "draft") {
    return {
      askId,
      publication: existing.publication,
      title: existing.title,
      publishAt: `/app/${encodeURIComponent(page.projectId)}`,
    };
  }
  const saved = await executeAsk(uid, {
    action: "save",
    id: askId,
    expectedRevision: existing?.revision ?? 0,
    projectId: page.projectId,
    kind: "need",
    title,
    text: (input.text ?? loop.title).slice(0, 2000),
    reach: input.reach ?? null,
    expiresOn: addDays(calendarDay(now), ASK_DAYS),
    source: `${SOURCE_PREFIX}${projectId}:${loop.id}`,
  }).catch(asRecordRule);
  await recordEvents(
    db,
    grant,
    projectId,
    [
      {
        clientId: `ask-drafted-${askId}`,
        kind: "note",
        title: `Asked for help: ${title}`.slice(0, RECORD_LIMITS.title),
        body: "Drafted as an ask. A person reads it over and publishes it from the project's page.",
      },
    ],
    now,
  );
  return {
    askId,
    publication: saved.publication,
    title: saved.title,
    publishAt: `/app/${encodeURIComponent(page.projectId)}`,
  };
}

export interface AskReply {
  readonly id: string;
  readonly askId: string;
  readonly subject: string;
  readonly senderName: string;
  readonly message: string;
  readonly createdAt: string;
}

/**
 * A reply to an ask the record drafted comes back to that project as a
 * question only a person answers: no agent claims it and none finds it in its
 * inbox. The stranger's words stay in the Ask, read on the project's page; the
 * record carries only the owner's own ask title. Asks made elsewhere are left
 * alone; writing it twice is the same write.
 */
export async function bringBackAskReply(
  db: Firestore,
  reply: AskReply,
  now: Date,
): Promise<boolean> {
  const ask = await askStore.get(reply.askId);
  const link = ask?.source?.startsWith(SOURCE_PREFIX)
    ? ask.source.slice(SOURCE_PREFIX.length).split(":")
    : null;
  const [projectId, loopId] = link ?? [];
  if (!ask || !projectId || !loopId) {
    return false;
  }
  const project = await loadProject(db, projectId).catch(() => null);
  if (!project || project.members[ask.ownerId] !== "owner") {
    return false;
  }
  const page = await pageFor(db, project, ask.ownerId);
  await recordEvents(
    db,
    systemGrant(ASK_REPLY_JOB, ask.ownerId),
    projectId,
    [askReplyEvent(reply, ask.title, page)],
    now,
  );
  return true;
}

/**
 * What the record files for one reply: a question (needs a person, handed to
 * nobody, so it sits in Your call and never in an agent's inbox), worded from
 * the owner's own ask. Nothing the replier wrote, not even their name.
 */
export function askReplyEvent(
  reply: Pick<AskReply, "id" | "createdAt">,
  askTitle: string,
  page: ProjectReference | null,
) {
  const where = page
    ? `/app/${encodeURIComponent(page.projectId)}`
    : "the project's page";
  return {
    clientId: `ask-reply-${reply.id}-${reply.createdAt}`,
    kind: "question" as const,
    title: `Someone answered your ask: ${askTitle}`.slice(
      0,
      RECORD_LIMITS.title,
    ),
    body: `Read the reply and answer it in person at ${where}. It came from outside the project, so agents don't see it.`,
  };
}
