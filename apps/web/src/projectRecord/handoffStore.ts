import { createHmac } from "node:crypto";

import {
  agentKeySchema,
  deliveredLineSchema,
  HANDOFF_LIMITS,
  HANDOFF_STATE_WORDS,
  handoffPartyView,
  handoffSchema,
  handoffView,
  handleKey,
  measureDataSchema,
  recordEventSchema,
  recordProjectSchema,
  recordSourceSchema,
  type Actor,
  type AgentScope,
  type DeliveredLine,
  type DoneWhen,
  type Handoff,
  type HandoffAnswer,
  type HandoffCheckIn,
  type HandoffClosedBy,
  type HandoffCreate,
  type HandoffOutsideMove,
  type HandoffParty,
  type HandoffSteps,
  type HandoffUpdate,
  type HandoffView,
  type RecordEvent,
  type RecordProject,
  type RecordSource,
  SOURCE_KIND_FACTS,
} from "@buffalo/schema";
import type {
  DocumentReference,
  DocumentSnapshot,
  Firestore,
  QuerySnapshot,
  Transaction,
} from "firebase-admin/firestore";
import { z } from "zod";

import { uidOfHandle } from "./accountStore";
import {
  findProject,
  loadProject,
  projectRef,
  RECORD_COLLECTIONS,
} from "./collectionsStore";
import type { People } from "./contracts";
import {
  assertReads,
  authorize,
  limitedTo,
  RecordRuleBroken,
  sha256,
  unread,
  type ActorGrant,
} from "./core";
import {
  closersFor,
  deliveredLine,
  doneEvent,
  doneWhenWords,
  outsideDoneWhenWords,
  pageOnSite,
  type Closer,
  type Doer,
} from "./doneWhen";
import { readStoredEvent } from "./eventLogStore";
import { evidenceWriter } from "./evidenceStore";
import { routeKindWords } from "./handoffRules";
import {
  readRulesContext,
  readSwitchboard,
  routeTakers,
  type SwitchboardRead,
} from "./handoffRulesStore";
import {
  actorParty,
  actsAsOutside,
  actsFor,
  afterKeyRevoked,
  asksFor,
  afterLeaving,
  answerConsent,
  closeOnEvidence,
  handoffId,
  HANDOFF_OUTSIDE_JOB,
  isSuggested,
  moveAsOutside,
  moveHandoff,
  nextFor,
  OUTSIDE_PROJECT_ID,
  outsidePerson,
  partyHolder,
  partyKey,
  planHandoff,
  shownTo,
  withoutMover,
  type HandoffTurn,
} from "./handoffs";
import type { WaitedNumber } from "./openWork";
import { newestOpen, readOpenWork, repoWorkOf } from "./openWorkStore";
import { readPeople } from "./people";
import { githubRepoOf } from "./repoName";
import { waitingOn, type WaitingOnRead } from "./waitingOn";
import {
  WARM_START_DAYS,
  warmRecordLines,
  warmWindow,
  type WarmStart,
} from "./warmStart";

import { createConfiguredProcessSalt } from "@/lib/configuredProcessSalt";
import { getSiteUrl } from "@/lib/siteOrigin";
import { todayIso } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

function site(): string {
  return getSiteUrl().replace(/\/+$/u, "");
}

/** The short page where a person reads a handoff and approves its step. */
export function handoffLink(id: string): string {
  return `${site()}/h/${id}`;
}

/** The private page someone outside the project opens, with no account. */
export function outsideLink(token: string): string {
  return `${site()}/o/${token}`;
}

/** A handoff as one caller reads it: its link, whose move it is and what to call next. */
export type HandoffRead = HandoffView & {
  readonly projectName: string;
  readonly link: string;
  readonly turn: HandoffTurn;
  readonly next: string;
  /** What closes it by itself, in words; null when nothing does. */
  readonly closesWhen: string | null;
  /** True when the caller is the outside party it was handed to: it shows only the ask and its moves. */
  readonly outside?: true;
};

/** Delivered lines, the closed history, and warm starts read this many. */
const LAST = 3;

/** The name a party goes by, from names already read. */
function partyName(party: HandoffParty, people: People): string {
  if (party.kind === "person") {
    return people[party.id]?.name ?? "Someone";
  }
  if (party.kind === "agent") {
    return `${party.label} (${people[party.holderId]?.name ?? "someone"}'s agent)`;
  }
  return `${party.name} (outside the team)`;
}

/**
 * The people a handoff's readers may see named: never the account a handle
 * named, so who asked can't tell whether it exists.
 */
function namesFor(handoff: Handoff): string[] {
  const outside = outsidePerson(handoff.to);
  return handoff.involved.filter((uid) => uid !== outside);
}

/**
 * What the outside party reads, field by field: the ask, its detail and
 * address, the moves (each mover named only as who asked, a source, or them;
 * a source's words blanked) and the links. Nothing of the project: not its
 * id, name, sources, done-when, evidence, approvals or people.
 */
function outsideView(handoff: Handoff, people: People): HandoffView {
  const hide = (actor: Actor): Actor =>
    actor.kind === "system"
      ? actor
      : { kind: "system", job: actor.kind === "source" ? "source" : "asker" };
  return {
    id: handoff.id,
    projectId: OUTSIDE_PROJECT_ID,
    ask: handoff.ask,
    detail: handoff.detail,
    url: handoff.url,
    needsPerson: handoff.needsPerson,
    from: {
      kind: "outside",
      name: partyName(handoff.from, people),
      handle: null,
    },
    to: handoffPartyView(handoff.to),
    state: handoff.state,
    stateWords: HANDOFF_STATE_WORDS[handoff.state],
    history: handoff.history.map((move) => ({
      state: move.state,
      at: move.at,
      by: hide(move.by),
      message: move.by.kind === "source" ? null : move.message,
    })),
    artifacts: handoff.artifacts,
    consent: null,
    doneWhen: null,
    closedBy: handoff.closedBy,
    evidence: null,
    rule: null,
    createdAt: handoff.createdAt,
    updatedAt: handoff.updatedAt,
  };
}

function readFor(
  handoff: Handoff,
  viewer: Actor,
  projectName: string,
  people: People = {},
  labels: ReadonlyMap<string, string> = new Map(),
): HandoffRead {
  const link = handoffLink(handoff.id);
  const outside = actsAsOutside(viewer, handoff) && !asksFor(viewer, handoff);
  const closesWhen = !handoff.doneWhen
    ? null
    : outside
      ? outsideDoneWhenWords(handoff.doneWhen)
      : doneWhenWords(handoff.doneWhen, labels.get(handoff.doneWhen.sourceId));
  if (outside) {
    return {
      ...outsideView(handoff, people),
      projectName: `From ${partyName(handoff.from, people)}`,
      link,
      closesWhen,
      outside: true,
      ...nextFor(handoff, viewer, link),
    };
  }
  return {
    ...handoffView(handoff),
    projectName,
    link,
    closesWhen,
    ...nextFor(handoff, viewer, link),
  };
}

/** Handoffs live top-level, one document each, named by their Project. */
function handoffs(db: Firestore) {
  return db.collection(RECORD_COLLECTIONS.handoffs);
}

function delivered(db: Firestore) {
  return db.collection(RECORD_COLLECTIONS.delivered);
}

function parsed(snap: QuerySnapshot | { docs: DocumentSnapshot[] }) {
  return snap.docs.flatMap((doc) => {
    const handoff = handoffSchema.safeParse(doc.data());
    return handoff.success ? [{ ref: doc.ref, handoff: handoff.data }] : [];
  });
}

function sourcesOf(snap: QuerySnapshot): RecordSource[] {
  return snap.docs.flatMap((doc) => {
    const source = recordSourceSchema.safeParse(doc.data()).data;
    return source ? [source] : [];
  });
}

/** A done-when must name evidence one of the project's own sources can show. */
function checkDoneWhen(doneWhen: DoneWhen, sources: readonly RecordSource[]) {
  const source = sources.find((s) => s.id === doneWhen.sourceId && !unread(s));
  const fits =
    source !== undefined &&
    (doneWhen.kind === "commit"
      ? source.kind === "repo"
      : doneWhen.kind === "issue" || doneWhen.kind === "merge"
        ? githubRepoOf(source) !== null
        : doneWhen.kind === "ship"
          ? SOURCE_KIND_FACTS[source.kind].ships !== null
          : doneWhen.kind === "check"
            ? source.kind === "site"
            : doneWhen.kind === "page"
              ? source.kind === "site" && pageOnSite(doneWhen.url, source.url)
              : true);
  if (!fits) {
    throw new RecordRuleBroken(
      "invalid",
      "That doneWhen isn't evidence this project's sources can show. Pass one of closers from buffalo.handoffs { projectId }",
    );
  }
}

const outsideBudgetSchema = z.object({ count: z.number().int().min(0) });

/**
 * The counter of asks one person (their own and their agents' together)
 * hands outside their projects on one UTC day, read and bumped inside the
 * create's transaction. Its id is a hash: it holds no account id.
 */
function outsideBudget(db: Firestore, holder: string, now: Date) {
  const day = now.toISOString().slice(0, 10);
  return db
    .collection(RECORD_COLLECTIONS.outsideBudget)
    .doc(sha256(`outside-budget\n${holder}\n${day}`).slice(0, 40));
}

/** A server secret, so a retried create derives the same private link. */
const linkSecret = createConfiguredProcessSalt("SESSION_SECRET");

/**
 * The private link's token for one handoff: derived from a server secret,
 * who asked and the handoff's id, so a retry with the same clientId gets the
 * same link back. Only its hash is stored.
 */
function outsideToken(from: HandoffParty, id: string): string {
  return createHmac("sha256", linkSecret())
    .update(`handoff-outside-link\n${partyKey(from)}\n${id}`)
    .digest("base64url")
    .slice(0, 32);
}

/** Who it is handed to must be on the Project and able to work on it. */
async function resolveAssignee(
  db: Firestore,
  tx: Transaction,
  project: RecordProject,
  to: NonNullable<HandoffCreate["to"]>,
  outside: Extract<HandoffParty, { kind: "outside" }> | null,
): Promise<HandoffParty> {
  if (to.kind === "handle" || to.kind === "link") {
    return outside!;
  }
  const canWork = (uid: string) =>
    Object.hasOwn(project.members, uid) && project.members[uid] !== "viewer";
  if (to.kind === "person") {
    if (!canWork(to.id)) {
      throw new RecordRuleBroken(
        "invalid",
        'Hand it to an owner or contributor on this project, or outside it with { kind: "handle", handle } or { kind: "link", name }',
      );
    }
    return { kind: "person", id: to.id };
  }
  const snap = await tx.get(
    db.collection(RECORD_COLLECTIONS.agentKeys).doc(to.keyId),
  );
  const key = snap.exists ? agentKeySchema.safeParse(snap.data()).data : null;
  if (
    !key ||
    key.revokedAt ||
    !canWork(key.holderId) ||
    !key.scopes.includes("record") ||
    (key.projectIds !== null && !key.projectIds.includes(project.id))
  ) {
    throw new RecordRuleBroken(
      "invalid",
      "Hand it to an agent whose key reaches this project and can record",
    );
  }
  return {
    kind: "agent",
    keyId: key.id,
    holderId: key.holderId,
    label: key.label,
  };
}

/**
 * Who takes an ask made with no to: the first confirmed standing
 * route for its done-when's kind whose taker can still work on the project
 * and isn't who asks; with none, an agent's ask goes to its own person. A
 * route only picks who: what needs a person still needs one.
 */
async function routedAssignee(
  db: Firestore,
  tx: Transaction,
  project: RecordProject,
  grant: ActorGrant,
  doneWhen: DoneWhen | undefined,
): Promise<{ party: HandoffParty; routed: string | null }> {
  const asker = partyKey(actorParty(grant.actor));
  const context = await readRulesContext(db, project.id, tx);
  const takers = await routeTakers(db, tx, project, context, doneWhen);
  const taker = takers.find(({ party }) => partyKey(party) !== asker);
  if (taker) {
    return { party: taker.party, routed: routeKindWords(taker.route.kind) };
  }
  if (grant.actor.kind === "agent") {
    const holder = grant.actor.holderId;
    const role = project.members[holder];
    if (role && role !== "viewer") {
      return { party: { kind: "person", id: holder }, routed: null };
    }
  }
  throw new RecordRuleBroken(
    "invalid",
    'No confirmed route takes this kind of ask here: say who takes it with to { kind: "person", id } or { kind: "agent", keyId } from canHandTo',
  );
}

/** A handoff just made, and for one outside the project, the link to pass on. */
export type CreatedHandoff = HandoffRead & {
  /** Only for someone outside: shown when made and on a retry with the same clientId, never stored. */
  readonly outsideLink?: string;
};

/** Hand off work on a Project. Sending the same clientId again returns the first. */
export async function createHandoff(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  create: HandoffCreate,
  now: Date,
  checkIn?: Pick<HandoffCheckIn, "on" | "by">,
): Promise<CreatedHandoff> {
  const holder =
    grant.actor.kind === "person"
      ? grant.actor.id
      : grant.actor.kind === "agent"
        ? grant.actor.holderId
        : null;
  let outside: Extract<HandoffParty, { kind: "outside" }> | null = null;
  let token: string | null = null;
  if (create.to?.kind === "handle" || create.to?.kind === "link") {
    if (!holder) {
      throw new RecordRuleBroken(
        "forbidden",
        "Only a person or an agent hands off work",
      );
    }
    const from = actorParty(grant.actor);
    token = outsideToken(from, handoffId(projectId, from, create.clientId));
    const handle =
      create.to.kind === "handle" ? handleKey(create.to.handle) : null;
    const personId = handle ? await uidOfHandle(db, handle) : null;
    if (personId && personId === holder) {
      throw new RecordRuleBroken("invalid", "Hand it to someone else");
    }
    outside = {
      kind: "outside",
      name: handle
        ? `@${handle}`
        : create.to.kind === "link"
          ? create.to.name
          : "",
      handle,
      personId,
      linkHash: sha256(token),
    };
  }
  const made = await db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    authorize(grant, project, "record");
    const sources = create.doneWhen
      ? sourcesOf(
          await tx.get(
            projectRef(db, projectId).collection(RECORD_COLLECTIONS.sources),
          ),
        )
      : [];
    if (create.doneWhen) {
      checkDoneWhen(create.doneWhen, sources);
    }
    const routed = create.to
      ? {
          party: await resolveAssignee(db, tx, project, create.to, outside),
          routed: null,
        }
      : await routedAssignee(db, tx, project, grant, create.doneWhen);
    const to = routed.party;
    const planned = planHandoff({
      projectId,
      grant,
      create,
      to,
      checkIn,
      now,
    });
    const ref = handoffs(db).doc(planned.id);
    const budget = outside && holder ? outsideBudget(db, holder, now) : null;
    const [existing, open, spent] = await Promise.all([
      tx.get(ref),
      tx.get(
        handoffs(db)
          .where("projectId", "==", projectId)
          .where("open", "==", true)
          .select("id")
          .limit(HANDOFF_LIMITS.openPerProject),
      ),
      budget ? tx.get(budget) : null,
    ]);
    const labels = new Map(sources.map((s) => [s.id, s.label]));
    const linkHashOf = (h: Handoff) =>
      h.to.kind === "outside" ? h.to.linkHash : null;
    if (existing.exists) {
      const first = handoffSchema.parse(existing.data());
      return {
        linkHash: linkHashOf(first),
        read: readFor(first, grant.actor, project.name, {}, labels),
      };
    }
    if (open.docs.length >= HANDOFF_LIMITS.openPerProject) {
      throw new RecordRuleBroken(
        "conflict",
        `A project holds at most ${HANDOFF_LIMITS.openPerProject} open handoffs; finish some first`,
      );
    }
    if (budget) {
      const count =
        outsideBudgetSchema.safeParse(spent?.data()).data?.count ?? 0;
      if (count >= HANDOFF_LIMITS.outsidePerDay) {
        throw new RecordRuleBroken(
          "conflict",
          `A person hands at most ${HANDOFF_LIMITS.outsidePerDay} asks outside their projects a day; try again tomorrow`,
        );
      }
      tx.set(budget, { count: count + 1 });
    }
    tx.create(ref, planned);
    const read = readFor(planned, grant.actor, project.name, {}, labels);
    return {
      linkHash: linkHashOf(planned),
      read: routed.routed
        ? {
            ...read,
            next: `Handed by the standing route for ${routed.routed}. ${read.next}`,
          }
        : read,
    };
  });
  if (made.read.to.kind !== "outside") {
    return made.read;
  }
  // A retry with the same clientId derives the same token: the same link.
  if (!token || sha256(token) !== made.linkHash) {
    return {
      ...made.read,
      next: `Already handed to ${made.read.to.name}; its private link was shown once, when it was made. ${made.read.next}`,
    };
  }
  const url = outsideLink(token);
  const who = made.read.to.handle
    ? `${made.read.to.name}. If @${made.read.to.handle} has a Buffalo Projects account, it also waits in their Needs you`
    : made.read.to.name;
  return {
    ...made.read,
    outsideLink: url,
    // The same words whether or not a handle's account exists.
    next: `Nothing is sent: pass this private link on yourself to ${who}. ${url} It is shown only to you, now and on a retry with the same clientId. They see only the ask, its detail, address, done-when and moves, never the project. ${made.read.next}`,
  };
}

/** What became of one step sent from a check-in: suggested, or why it wasn't. */
export interface SentStep {
  readonly ask: string;
  readonly handoff: CreatedHandoff | null;
  readonly error: string | null;
}

/**
 * Suggest the next steps from one check-in, each to one person on one
 * project, by the same rules as any handoff. One that can't be handed over
 * says why and never stops the rest. Sending the same step for the same
 * check-in again returns the first, so a retry can't suggest it twice.
 */
export async function createSteps(
  db: Firestore,
  grant: ActorGrant,
  { checkIn, steps }: HandoffSteps,
  now: Date,
): Promise<SentStep[]> {
  if (checkIn > todayIso(now)) {
    throw new RecordRuleBroken("invalid", "That check-in hasn't happened yet");
  }
  const sent: SentStep[] = [];
  // One at a time: each reads how much the project and the sender have open.
  for (const { projectId, ask, by, doneWhen, ...step } of steps) {
    const to = step.to ?? { kind: "person", id: grant.principalId };
    try {
      if (to.kind === "agent") {
        throw new RecordRuleBroken(
          "invalid",
          "A next step goes to a person; they hand it to an agent themselves",
        );
      }
      const clientId = `checkin:${sha256(JSON.stringify([checkIn, ask, to])).slice(0, 40)}`;
      const handoff = await createHandoff(
        db,
        grant,
        projectId,
        {
          clientId,
          ask,
          to,
          needsPerson: false,
          ...(doneWhen && { doneWhen }),
        },
        now,
        { on: checkIn, ...(by && { by }) },
      );
      sent.push({ ask, handoff, error: null });
    } catch (error) {
      if (!(error instanceof RecordRuleBroken)) {
        throw error;
      }
      sent.push({ ask, handoff: null, error: error.message });
    }
  }
  return sent;
}

/** Names for who asked and who does each handoff, read before any write. */
function partyPeople(handoffs: readonly Handoff[]): Promise<People> {
  return readPeople(
    handoffs.flatMap(({ from, to }) =>
      [partyHolder(from), partyHolder(to)].filter(
        (uid): uid is string => uid !== null,
      ),
    ),
  );
}

function doerOf(handoff: Handoff, people: People): Doer {
  const to = handoff.to;
  if (to.kind === "person") {
    return {
      holderId: to.id,
      agent: null,
      name: partyName(to, people),
      outside: false,
    };
  }
  if (to.kind === "agent") {
    return {
      holderId: to.holderId,
      agent: { keyId: to.keyId, label: to.label },
      name: partyName(to, people),
      outside: false,
    };
  }
  return {
    holderId: to.personId,
    agent: null,
    name: `${to.name} (outside the team)`,
    outside: true,
  };
}

function closerName(closer: Actor, people: People): string {
  if (closer.kind === "person") {
    return people[closer.id]?.name ?? "someone";
  }
  if (closer.kind === "agent") {
    return `agent ${closer.label}`;
  }
  return closer.kind === "system" && closer.job === HANDOFF_OUTSIDE_JOB
    ? "them"
    : "Buffalo Projects";
}

/**
 * A handoff that just completed leaves two lines: "Done: <ask>" on its
 * project's record, and a delivered line on the account of whoever did it.
 * Someone outside gets theirs only when their own account or agent finished
 * it (`byOutsideAccount`): never when who asked accepted it, evidence closed
 * it, or its link did, since who asked holds the link too.
 * Both have ids named by the handoff, so writing them again changes nothing.
 * Call after every read in the transaction.
 */
function writeClosedLines(
  tx: Transaction,
  db: Firestore,
  handoff: Handoff,
  projectName: string,
  closer: Actor,
  people: People,
  now: Date,
  byOutsideAccount = false,
): void {
  const doer = doerOf(handoff, people);
  const event = doneEvent({
    handoff,
    doer,
    closer,
    closerName: closerName(closer, people),
    byDoer:
      (closer.kind === "system" && closer.job === HANDOFF_OUTSIDE_JOB) ||
      (closer.kind === "person" && closer.id === partyHolder(handoff.to)),
    now,
  });
  evidenceWriter(tx, db, handoff.projectId).set(
    "events",
    event.id,
    recordEventSchema.parse(event),
  );
  const line =
    doer.outside && !byOutsideAccount
      ? null
      : deliveredLine({
          handoff,
          doer,
          projectName,
          askedBy: partyName(handoff.from, people),
        });
  if (line) {
    tx.set(delivered(db).doc(line.id), deliveredLineSchema.parse(line));
  }
}

/**
 * Nothing closes a next step before it is accepted, so what a source showed
 * meanwhile closes it as it is. Read before any write.
 */
async function closeOnAccept(
  db: Firestore,
  tx: Transaction,
  ref: DocumentReference,
  before: Handoff,
  after: Handoff,
  now: Date,
): Promise<Handoff> {
  if (!isSuggested(before) || isSuggested(after) || !after.doneWhen) {
    return after;
  }
  const snap = await tx.get(
    projectRef(db, after.projectId)
      .collection(RECORD_COLLECTIONS.events)
      .where("at", ">=", after.createdAt)
      .orderBy("at", "desc")
      .limit(WARM_EVENTS_MAX),
  );
  const events = snap.docs.flatMap((doc) => {
    const event = readStoredEvent(doc.data());
    return event ? [event] : [];
  });
  return (
    planEvidence([{ ref, handoff: after }], events, now)[0]?.after ?? after
  );
}

function justCompleted(before: Handoff, after: Handoff): boolean {
  return after.state === "completed" && before.state !== "completed";
}

/**
 * Whether a caller is who a handoff was sent to outside its project. That is
 * its person's own, so a key limited to some projects never is.
 */
function reachesOutside(grant: ActorGrant, handoff: Handoff): boolean {
  return limitedTo(grant) === null && actsAsOutside(grant.actor, handoff);
}

/** Whether a caller may act on what was handed to it from outside the project. */
function outsideGrant(grant: ActorGrant): boolean {
  return grant.scopes === "person" || grant.scopes.includes("record");
}

/** Move a handoff's state, with a message and links to what was made. */
export async function updateHandoff(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  id: string,
  update: HandoffUpdate,
  now: Date,
): Promise<HandoffRead> {
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(handoffs(db).doc(id));
    const handoff = snap.exists
      ? handoffSchema.safeParse(snap.data()).data
      : undefined;
    // Someone outside passes back the projectId they read: OUTSIDE_PROJECT_ID.
    const reached =
      handoff?.projectId === projectId ||
      (handoff !== undefined &&
        projectId === OUTSIDE_PROJECT_ID &&
        reachesOutside(grant, handoff));
    const shown =
      handoff !== undefined &&
      (shownTo(handoff, grant.principalId) || reachesOutside(grant, handoff));
    if (!handoff || !reached || !shown) {
      throw new RecordRuleBroken(
        "not-found",
        "That handoff is unavailable. List this project's with buffalo.handoffs { projectId }",
      );
    }
    const project = await loadProject(db, handoff.projectId, tx);
    // Someone outside the project reaches only what was handed to them.
    const fromOutside =
      reachesOutside(grant, handoff) && !asksFor(grant.actor, handoff);
    if (fromOutside) {
      if (!outsideGrant(grant)) {
        throw new RecordRuleBroken("forbidden", "This key can't record");
      }
    } else {
      authorize(grant, project, "record");
    }
    const moved = await closeOnAccept(
      db,
      tx,
      snap.ref,
      handoff,
      moveHandoff(handoff, grant.actor, update, now),
      now,
    );
    const people = await readPeople(namesFor(moved));
    if (moved !== handoff) {
      tx.set(snap.ref, moved);
      if (justCompleted(handoff, moved)) {
        const last = moved.history.at(-1)!.by;
        const closer: Actor =
          fromOutside && last.kind !== "source"
            ? { kind: "system", job: HANDOFF_OUTSIDE_JOB }
            : last;
        writeClosedLines(
          tx,
          db,
          moved,
          project.name,
          closer,
          people,
          now,
          fromOutside && last.kind !== "source",
        );
      }
    }
    return readFor(moved, grant.actor, project.name, people);
  });
}

/** Events in the warm start's window; more than this says "at least". */
const WARM_EVENTS_MAX = 2_000;

/**
 * A warm start for whoever picks a handoff up: the project's sourced record
 * over 28 days, its open handoffs and this one's moves so far.
 */
async function readWarmStart(
  db: Firestore,
  project: RecordProject,
  handoff: Handoff,
  people: People,
  principalId: string,
  now: Date,
): Promise<WarmStart> {
  const base = projectRef(db, project.id);
  const since = new Date(now.getTime() - WARM_START_DAYS * DAY_MS);
  const [sourceSnap, eventSnap, openSnap] = await Promise.all([
    base.collection(RECORD_COLLECTIONS.sources).get(),
    base
      .collection(RECORD_COLLECTIONS.events)
      .where("at", ">=", since.toISOString())
      .orderBy("at", "desc")
      .limit(WARM_EVENTS_MAX)
      .get(),
    handoffs(db)
      .where("projectId", "==", project.id)
      .where("open", "==", true)
      .limit(50)
      .get(),
  ]);
  const sources = sourcesOf(sourceSnap);
  const labels = new Map(sources.map((s) => [s.id, s.label]));
  const events = eventSnap.docs.flatMap((doc) => {
    const event = readStoredEvent(doc.data());
    return event ? [event] : [];
  });
  const capped = eventSnap.docs.length >= WARM_EVENTS_MAX;
  const open = parsed(openSnap)
    .map(({ handoff: h }) => h)
    .filter((h) => shownTo(h, principalId))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const openNames = await readPeople(open.flatMap(namesFor));
  const names = { ...openNames, ...people };
  const moverName = (actor: Actor): string => {
    if (actor.kind === "person") {
      return names[actor.id]?.name ?? "Someone";
    }
    if (actor.kind === "agent") {
      return `${actor.label} (agent)`;
    }
    if (actor.kind === "source") {
      return `${labels.get(actor.sourceId) ?? "a source"} (source)`;
    }
    return actor.job === HANDOFF_OUTSIDE_JOB
      ? partyName(handoff.to, names)
      : "Buffalo Projects";
  };
  return {
    project: project.name,
    window: warmWindow(now, capped),
    record: warmRecordLines({ sources, events, capped, now }),
    openHandoffs: open.map((h) => ({
      id: h.id,
      ask: h.ask,
      state: h.state,
      to: partyName(h.to, names),
      closesWhen: h.doneWhen
        ? doneWhenWords(h.doneWhen, labels.get(h.doneWhen.sourceId))
        : null,
    })),
    moves: handoff.history.map((move) => ({
      at: move.at,
      state: move.state,
      by: moverName(move.by),
      message: move.message,
    })),
  };
}

/**
 * One handoff by its id, for anyone who can read its Project, with a warm
 * start (`context`) for the agent picking it up. Someone outside the project
 * it was handed to reads only the ask and its moves.
 */
export async function readHandoff(
  db: Firestore,
  grant: ActorGrant,
  id: string,
  now: Date = new Date(),
): Promise<
  HandoffRead & {
    readonly canApprove: boolean;
    readonly people: People;
    readonly context: WarmStart | null;
  }
> {
  const snap = await handoffs(db).doc(id).get();
  const handoff = snap.exists
    ? handoffSchema.safeParse(snap.data()).data
    : undefined;
  if (!handoff) {
    throw new RecordRuleBroken("not-found", "That handoff is unavailable");
  }
  const project = await findProject(db, handoff.projectId);
  if (!project) {
    throw new RecordRuleBroken("not-found", "That handoff is unavailable");
  }
  const actor = grant.actor;
  if (reachesOutside(grant, handoff) && !asksFor(actor, handoff)) {
    assertReads(grant);
    const people = await readPeople(
      [partyHolder(handoff.from)].filter((uid): uid is string => uid !== null),
    );
    return {
      ...readFor(handoff, actor, project.name, people),
      canApprove: false,
      people: {},
      context: null,
    };
  }
  authorize(grant, project, "read");
  if (!shownTo(handoff, grant.principalId)) {
    throw new RecordRuleBroken("not-found", "That handoff is unavailable");
  }
  const people = await readPeople(namesFor(handoff));
  const context = await readWarmStart(
    db,
    project,
    handoff,
    people,
    grant.principalId,
    now,
  );
  return {
    ...readFor(handoff, actor, project.name, people),
    closesWhen: handoff.doneWhen
      ? (context.openHandoffs.find((h) => h.id === handoff.id)?.closesWhen ??
        doneWhenWords(handoff.doneWhen))
      : null,
    canApprove:
      actor.kind === "person" &&
      handoff.open &&
      handoff.consent?.status === "pending" &&
      handoff.holders.includes(actor.id),
    people,
    context,
  };
}

/** A signed-in person approves or declines the step a handoff waits on. */
export async function answerHandoff(
  db: Firestore,
  grant: ActorGrant,
  id: string,
  answer: HandoffAnswer,
  now: Date,
): Promise<HandoffRead> {
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(handoffs(db).doc(id));
    const handoff = snap.exists
      ? handoffSchema.safeParse(snap.data()).data
      : undefined;
    if (!handoff) {
      throw new RecordRuleBroken("not-found", "That handoff is unavailable");
    }
    const project = await loadProject(db, handoff.projectId, tx);
    authorize(grant, project, "record");
    const answered = answerConsent(handoff, grant.actor, answer, now);
    tx.set(snap.ref, answered);
    return readFor(answered, grant.actor, project.name);
  });
}

/** What someone (or an agent) on a project has closed there: counts, never a score. */
export interface ClosedHistory {
  readonly total: number;
  /** Closed by a source's evidence, by the done-when's kind. */
  readonly byEvidence: Readonly<Partial<Record<DoneWhen["kind"], number>>>;
  /** Closed by someone's word: who it was handed to, or who asked, said done. */
  readonly byWord: number;
  /** The last few asks finished, newest first. */
  readonly last: readonly {
    readonly ask: string;
    readonly closedAt: string;
    readonly closedBy: HandoffClosedBy | null;
  }[];
}

function closedHistory(
  completed: readonly Handoff[],
  key: string,
): ClosedHistory {
  const theirs = completed
    .filter((h) => partyKey(h.to) === key)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const byEvidence: Partial<Record<DoneWhen["kind"], number>> = {};
  let byWord = 0;
  for (const h of theirs) {
    if (h.closedBy === "evidence" && h.doneWhen) {
      byEvidence[h.doneWhen.kind] = (byEvidence[h.doneWhen.kind] ?? 0) + 1;
    } else {
      byWord += 1;
    }
  }
  return {
    total: theirs.length,
    byEvidence,
    byWord,
    last: theirs.slice(0, LAST).map((h) => ({
      ask: h.ask,
      closedAt: h.updatedAt,
      closedBy: h.closedBy,
    })),
  };
}

/** Someone a handoff can go to on a Project: a person, or an agent key that reaches it. */
export type HandoffTarget =
  | {
      readonly to: { readonly kind: "person"; readonly id: string };
      readonly name: string;
      readonly role: "owner" | "contributor";
      readonly you: boolean;
      /** What they have closed on this project. */
      readonly closed: ClosedHistory;
    }
  | {
      readonly to: { readonly kind: "agent"; readonly keyId: string };
      readonly name: string;
      /** Whose agent it is. */
      readonly holder: string;
      readonly holderId: string;
      readonly you: boolean;
      readonly lastUsedAt: string | null;
      /** What its key may do. */
      readonly scopes: readonly AgentScope[];
      /** What it has closed on this project. */
      readonly closed: ClosedHistory;
    };

/**
 * Who a caller can hand work to on a Project: its owners and contributors,
 * and every live key of theirs that reaches it and can record, each with
 * what it has closed there. Names only, never an email; no ranking. The
 * caller itself is marked `you`.
 */
export async function readHandoffTargets(
  db: Firestore,
  grant: ActorGrant,
  project: RecordProject,
  completed: readonly Handoff[] = [],
): Promise<HandoffTarget[]> {
  const workers = Object.keys(project.members)
    .filter((uid) => project.members[uid] !== "viewer")
    .sort();
  if (!workers.length) {
    return [];
  }
  const [people, keys] = await Promise.all([
    readPeople(workers),
    db
      .collection(RECORD_COLLECTIONS.agentKeys)
      .where("holderId", "in", workers.slice(0, 30))
      .limit(300)
      .get(),
  ]);
  const actor = grant.actor;
  const targets: HandoffTarget[] = workers.map((uid) => ({
    to: { kind: "person", id: uid },
    name: people[uid]?.name ?? "Someone",
    role: project.members[uid] === "owner" ? "owner" : "contributor",
    you: actor.kind === "person" && actor.id === uid,
    closed: closedHistory(completed, `p:${uid}`),
  }));
  const agents = keys.docs
    .flatMap((doc) => {
      const key = agentKeySchema.safeParse(doc.data()).data;
      return key &&
        !key.revokedAt &&
        key.scopes.includes("record") &&
        (key.projectIds === null || key.projectIds.includes(project.id))
        ? [key]
        : [];
    })
    .sort((a, b) =>
      (b.lastUsedAt ?? b.createdAt).localeCompare(a.lastUsedAt ?? a.createdAt),
    );
  for (const key of agents) {
    targets.push({
      to: { kind: "agent", keyId: key.id },
      name: key.label,
      holder: people[key.holderId]?.name ?? "Someone",
      holderId: key.holderId,
      you: actor.kind === "agent" && actor.keyId === key.id,
      lastUsedAt: key.lastUsedAt,
      scopes: key.scopes.filter((scope) => scope !== "loops"),
      closed: closedHistory(completed, `a:${key.id}`),
    });
  }
  return targets;
}

/** The latest value each source's own reader wrote per measure, for closers. */
async function latestMeasures(db: Firestore, projectId: string) {
  const snap = await projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.latest)
    .limit(500)
    .get();
  return snap.docs.flatMap((doc) => {
    const event = readStoredEvent(doc.data());
    const data =
      event?.kind === "measure" && event.actor.kind === "source"
        ? measureDataSchema.safeParse(event.data).data
        : undefined;
    return event?.sourceId && data
      ? [{ sourceId: event.sourceId, name: data.name, value: data.value }]
      : [];
  });
}

/**
 * A Project's handoffs, open ones first, newest first within each, who the
 * caller can hand work to there, closers: the done-when options its
 * sources can show, each ready to pass to buffalo.handoff, and who it all
 * waits on. Only ever for the project's own people and their agents: what a
 * private repository shows is in it.
 */
export async function listProjectHandoffs(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  options: { openOnly: boolean },
  now = new Date(),
): Promise<{
  handoffs: HandoffRead[];
  canHandTo: HandoffTarget[];
  closers: Closer[];
  /** Who the project waits on, across its handoffs and GitHub. */
  waitingOn: WaitingOnRead;
  /** Rules in force here, standing routes, and routes its history suggests. */
  switchboard: SwitchboardRead;
  people: People;
}> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  const ofProject = handoffs(db).where("projectId", "==", projectId);
  // Open ones are read on their own (a project holds at most 200), so a long
  // finished history never crowds them out; finished ones are a sample.
  const [openSnap, allSnap, completedSnap, sourceSnap, measures, work] =
    await Promise.all([
      ofProject
        .where("open", "==", true)
        .limit(HANDOFF_LIMITS.openPerProject)
        .get(),
      options.openOnly ? null : ofProject.limit(500).get(),
      ofProject.where("state", "==", "completed").limit(500).get(),
      projectRef(db, projectId).collection(RECORD_COLLECTIONS.sources).get(),
      latestMeasures(db, projectId),
      readOpenWork(db, projectId),
    ]);
  const completed = parsed(completedSnap).map(({ handoff }) => handoff);
  const sources = sourcesOf(sourceSnap);
  const labels = new Map(sources.map((s) => [s.id, s.label]));
  const [canHandTo, switchboard] = await Promise.all([
    readHandoffTargets(db, grant, project, completed),
    readSwitchboard(db, grant, project, completed, labels),
  ]);
  const byId = new Map<string, Handoff>();
  for (const snap of [openSnap, allSnap]) {
    for (const { handoff } of snap ? parsed(snap) : []) {
      byId.set(handoff.id, handoff);
    }
  }
  const listed = [...byId.values()]
    .filter((handoff) => shownTo(handoff, grant.principalId))
    .sort(
      (a, b) =>
        Number(b.open) - Number(a.open) ||
        b.createdAt.localeCompare(a.createdAt),
    )
    .slice(0, 200);
  const people = await peopleIn(listed);
  const repos = repoWorkOf(sources, work);
  const read = listed.map((handoff) =>
    readFor(handoff, grant.actor, project.name, people, labels),
  );
  return {
    handoffs: read,
    canHandTo,
    closers: closersFor(sources, measures, newestOpen(repos)),
    waitingOn: waitingOn({ handoffs: read, people, repos, now }),
    switchboard,
    people,
  };
}

/**
 * The open handoffs of projects the caller was already let read, by project
 * id: the same ones, read the same way, as listProjectHandoffs with openOnly,
 * without the finished history, sources, rules and keys it also reads. Names
 * come back once for everyone the handoffs mention.
 */
export async function readOpenHandoffsOf(
  db: Firestore,
  grant: ActorGrant,
  projects: readonly RecordProject[],
): Promise<{ open: Map<string, HandoffRead[]>; people: People }> {
  const found = await Promise.all(
    projects.map(async (project) => {
      const snap = await handoffs(db)
        .where("projectId", "==", project.id)
        .where("open", "==", true)
        .limit(HANDOFF_LIMITS.openPerProject)
        .get();
      return {
        project,
        listed: parsed(snap)
          .map(({ handoff }) => handoff)
          .filter((handoff) => shownTo(handoff, grant.principalId))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      };
    }),
  );
  // readPeople names 200 at most, and a big team can mention more.
  const uids = [
    ...new Set(found.flatMap(({ listed }) => listed.flatMap(namesFor))),
  ];
  const people: People = {};
  for (let i = 0; i < uids.length; i += 200) {
    Object.assign(people, await readPeople(uids.slice(i, i + 200)));
  }
  return {
    open: new Map(
      found.map(({ project, listed }) => [
        project.id,
        listed.map((handoff) =>
          readFor(handoff, grant.actor, project.name, people),
        ),
      ]),
    ),
    people,
  };
}

/** A project's rules, routes and suggested routes, on their own. */
export async function readProjectRules(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
): Promise<
  SwitchboardRead & { readonly projectId: string; readonly projectName: string }
> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  const [completedSnap, sourceSnap] = await Promise.all([
    handoffs(db)
      .where("projectId", "==", projectId)
      .where("state", "==", "completed")
      .limit(500)
      .get(),
    projectRef(db, projectId).collection(RECORD_COLLECTIONS.sources).get(),
  ]);
  const labels = new Map(sourcesOf(sourceSnap).map((s) => [s.id, s.label]));
  return {
    projectId,
    projectName: project.name,
    ...(await readSwitchboard(
      db,
      grant,
      project,
      parsed(completedSnap).map(({ handoff }) => handoff),
      labels,
    )),
  };
}

export interface Waiting {
  /** Your move now, oldest first. */
  readonly waiting: readonly HandoffRead[];
  /** How many are your move, per Project id. */
  readonly counts: Readonly<Record<string, number>>;
  readonly total: number;
  /** Open handoffs you asked for that are someone else's move, oldest first. */
  readonly asked: readonly HandoffRead[];
  /**
   * For an agent: what waits on the person who holds its key (work handed
   * to them, approvals and questions), on Projects this key reaches.
   */
  readonly forYourPerson: readonly HandoffRead[];
  /** With `since`: every handoff of yours that changed after it, finished ones too. */
  readonly changed: readonly HandoffRead[] | null;
  /**
   * What the person (or who holds the key) accepted from their last check-in,
   * done or not, and older steps still open, oldest first. Only theirs.
   */
  readonly lastCheckIn: readonly HandoffRead[];
  /** Pass as `since` next time to get only what changed. */
  readonly cursor: string;
  /** Names for the people these handoffs mention, by uid: who asked, who has it, who moved it. */
  readonly people: People;
  /**
   * What you (or your agents) finished, newest first: your own private
   * lines, each with what was asked, where, when and closed by what.
   */
  readonly delivered: readonly DeliveredLine[];
}

/** A finished step stops being read back once its check-in is this old. */
const LAST_CHECK_IN_DAYS = 28;

/** Names for every person a list of handoffs may show, read once. */
function peopleIn(handoffs: Iterable<Handoff>): Promise<People> {
  return readPeople([...handoffs].flatMap(namesFor));
}

/** A cursor never passes a minute before now, so a late commit is never skipped. */
const CURSOR_LAG_MS = 60_000;

/** Delivered lines a read returns. */
const DELIVERED_SHOWN = 20;

/**
 * A person's own delivered lines, newest first. A key limited to some projects
 * gets only theirs, and nobody gets one whose project has been deleted.
 */
export async function readDelivered(
  db: Firestore,
  holderId: string,
  limit: readonly string[] | null = null,
): Promise<DeliveredLine[]> {
  const snap = await delivered(db)
    .where("holderId", "==", holderId)
    .limit(500)
    .get();
  const lines = snap.docs.flatMap((doc) => {
    const line = deliveredLineSchema.safeParse(doc.data()).data;
    return line &&
      (!limit || (line.projectId !== null && limit.includes(line.projectId)))
      ? [line]
      : [];
  });
  const ids = [...new Set(lines.flatMap((line) => line.projectId ?? []))];
  const projects = ids.length
    ? await db.getAll(...ids.map((id) => projectRef(db, id)))
    : [];
  const there = new Set(projects.flatMap((p) => (p.exists ? [p.id] : [])));
  return lines
    .filter((line) => line.projectId === null || there.has(line.projectId))
    .sort((a, b) => b.closedAt.localeCompare(a.closedAt))
    .slice(0, DELIVERED_SHOWN);
}

/** When an account is deleted, its delivered lines go with it. */
export async function forgetDeliveredOf(
  db: Firestore,
  uid: string,
): Promise<number> {
  const snap = await delivered(db).where("holderId", "==", uid).get();
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = db.batch();
    for (const doc of snap.docs.slice(i, i + 400)) {
      batch.delete(doc.ref);
    }
    await batch.commit();
  }
  return snap.docs.length;
}

/**
 * An agent's finished handoffs that changed after a cursor. A first pass reads
 * only when each last changed, so whole documents are fetched for the few that
 * did. Firestore can't pick the newest here without a composite index, so past
 * 500 finished on one side this is a sample.
 */
async function finishedSince(
  db: Firestore,
  key: string,
  since: string,
): Promise<{ docs: DocumentSnapshot[] }> {
  const sides = await Promise.all(
    ["assignee", "asker"].map((side) =>
      handoffs(db)
        .where(side, "==", key)
        .where("open", "==", false)
        .select("updatedAt")
        .limit(500)
        .get(),
    ),
  );
  const refs = sides
    .flatMap((snap) => snap.docs)
    .filter((doc) => String(doc.get("updatedAt")) > since)
    .map((doc) => doc.ref);
  return { docs: refs.length ? await db.getAll(...refs) : [] };
}

/**
 * What waits on a caller, and with `since`, what changed. A person's move:
 * open work handed to them, and every approval or question that needs a
 * person they stand behind. An agent's move: work handed to its key that it
 * can act on now, and questions on what it asked. Only Projects the caller
 * still reaches count, and work handed to them from outside their projects
 * (by handle), which they read without the project.
 */
export async function readWaiting(
  db: Firestore,
  grant: ActorGrant,
  options: { since?: string | null; now?: Date } = {},
): Promise<Waiting> {
  const now = options.now ?? new Date();
  const cursor = new Date(now.getTime() - CURSOR_LAG_MS).toISOString();
  const actor = grant.actor;
  if (actor.kind !== "person" && actor.kind !== "agent") {
    return {
      waiting: [],
      counts: {},
      total: 0,
      asked: [],
      forYourPerson: [],
      changed: options.since ? [] : null,
      lastCheckIn: [],
      cursor,
      people: {},
      delivered: [],
    };
  }
  assertReads(grant);
  const mine = actor.kind === "person" ? `p:${actor.id}` : `a:${actor.keyId}`;
  const holder = actor.kind === "person" ? actor.id : actor.holderId;
  // Only open ones, so a long finished history never crowds them out; a
  // finished one waits on nobody. Two equality filters need no composite index.
  const openOnes = handoffs(db).where("open", "==", true);
  const [
    personSnap,
    assignedSnap,
    askedSnap,
    changedSnap,
    checkInSnap,
    deliveredLines,
  ] = await Promise.all([
    handoffs(db).where("waitingOn", "array-contains", holder).limit(500).get(),
    actor.kind === "agent"
      ? openOnes.where("assignee", "==", mine).limit(500).get()
      : null,
    openOnes.where("asker", "==", mine).limit(500).get(),
    !options.since
      ? null
      : actor.kind === "agent"
        ? finishedSince(db, mine, options.since)
        : handoffs(db)
            .where("involved", "array-contains", holder)
            .limit(500)
            .get(),
    handoffs(db)
      .where("assignee", "==", `p:${holder}`)
      .where("checkIn.accepted", "==", true)
      .limit(500)
      .get(),
    readDelivered(db, holder, limitedTo(grant)),
  ]);
  const accepted = parsed(checkInSnap).map(({ handoff }) => handoff);
  const byId = new Map(accepted.map((handoff) => [handoff.id, handoff]));
  for (const snap of [personSnap, assignedSnap, askedSnap, changedSnap]) {
    for (const { handoff } of snap ? parsed(snap) : []) {
      byId.set(handoff.id, handoff);
    }
  }
  const fromOutside = (h: Handoff) =>
    reachesOutside(grant, h) && !asksFor(actor, h);
  const projectIds = [...new Set([...byId.values()].map((h) => h.projectId))];
  const projects = projectIds.length
    ? await db.getAll(...projectIds.map((id) => projectRef(db, id)))
    : [];
  const names = new Map<string, string>();
  for (const snap of projects) {
    const project = snap.exists
      ? recordProjectSchema.safeParse(snap.data()).data
      : undefined;
    if (!project) {
      continue;
    }
    try {
      authorize(grant, project, "read");
      names.set(project.id, project.name);
    } catch (error) {
      if (!(error instanceof RecordRuleBroken)) {
        throw error;
      }
    }
  }
  const kept = [...byId.values()]
    .filter((h) => names.has(h.projectId) || fromOutside(h))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const people = await peopleIn(kept);
  const reads = kept.map((h) => ({
    handoff: h,
    read: readFor(h, actor, names.get(h.projectId) ?? "", people),
  }));
  const party = (h: Handoff) => asksFor(actor, h) || actsFor(actor, h.to);
  const theirs = new Set(accepted.map((h) => h.id));
  const steps = reads.filter(({ handoff }) => theirs.has(handoff.id));
  const lastOn = steps
    .map(({ handoff }) => handoff.checkIn?.on ?? "")
    .reduce(
      (a, b) => (a > b ? a : b),
      todayIso(new Date(now.getTime() - LAST_CHECK_IN_DAYS * DAY_MS)),
    );
  const lastCheckIn = steps
    .filter(({ handoff }) => handoff.open || handoff.checkIn?.on === lastOn)
    .sort((a, b) =>
      (a.handoff.checkIn?.on ?? "").localeCompare(b.handoff.checkIn?.on ?? ""),
    )
    .map(({ read }) => read);
  const waiting = reads
    .filter(({ read }) => read.turn === "yours")
    .map(({ read }) => read);
  const asked = reads
    .filter(
      ({ handoff, read }) =>
        handoff.open && handoff.asker === mine && read.turn !== "yours",
    )
    .map(({ read }) => read);
  const forYourPerson =
    actor.kind === "agent"
      ? reads
          .filter(
            ({ handoff, read }) =>
              handoff.open &&
              handoff.waitingOn.includes(holder) &&
              read.turn !== "yours",
          )
          .map(({ handoff }) =>
            readFor(
              handoff,
              { kind: "person", id: holder },
              names.get(handoff.projectId) ?? "",
              people,
            ),
          )
      : [];
  const since = options.since;
  const changed = since
    ? reads
        .filter(
          ({ handoff }) =>
            handoff.updatedAt > since &&
            (party(handoff) ||
              (actor.kind === "person" && handoff.involved.includes(holder))),
        )
        .sort((a, b) => a.handoff.updatedAt.localeCompare(b.handoff.updatedAt))
        .map(({ read }) => read)
    : null;
  const counts: Record<string, number> = {};
  for (const h of waiting) {
    counts[h.projectId] = (counts[h.projectId] ?? 0) + 1;
  }
  return {
    waiting,
    counts,
    total: waiting.length,
    asked,
    forYourPerson,
    changed,
    lastCheckIn,
    cursor,
    // Someone outside a project sees no names of its people.
    people: Object.fromEntries(
      Object.entries(people).filter(([uid]) =>
        kept.some((h) => !fromOutside(h) && namesFor(h).includes(uid)),
      ),
    ),
    delivered: deliveredLines,
  };
}

/**
 * How many handoffs wait on a caller or its person: one cheap count per
 * question, kept a few seconds, for the line every agent answer starts with.
 */
const WAITING_COUNT_MS = 20_000;
const waitingCounts = new Map<string, { at: number; count: number }>();

export async function countWaiting(
  db: Firestore,
  grant: ActorGrant,
  now: Date = new Date(),
): Promise<number> {
  const actor = grant.actor;
  if (
    (actor.kind !== "person" && actor.kind !== "agent") ||
    (grant.scopes !== "person" && !grant.scopes.includes("read"))
  ) {
    return 0;
  }
  const holder = actor.kind === "person" ? actor.id : actor.holderId;
  const key = actor.kind === "person" ? `p:${holder}` : `a:${actor.keyId}`;
  const held = waitingCounts.get(key);
  if (held && now.getTime() - held.at < WAITING_COUNT_MS) {
    return held.count;
  }
  // The same list buffalo.handoffs shows: only projects the caller still reaches.
  const waiting = await readWaiting(db, grant, { now });
  const count = waiting.total + waiting.forYourPerson.length;
  if (waitingCounts.size > 5_000) {
    waitingCounts.clear();
  }
  waitingCounts.set(key, { at: now.getTime(), count });
  return count;
}

/* Evidence: what a source's own reader writes closes what waits on it. */

/**
 * Read inside a source's write before any write: the project's open
 * handoffs whose done-when names one of these sources.
 */
export async function readEvidenceWaiting(
  db: Firestore,
  tx: Transaction,
  projectId: string,
  sourceIds: ReadonlySet<string>,
): Promise<{ ref: DocumentReference; handoff: Handoff }[]> {
  if (!sourceIds.size) {
    return [];
  }
  return parsed(
    await tx.get(
      handoffs(db)
        .where("projectId", "==", projectId)
        .where("open", "==", true)
        .limit(HANDOFF_LIMITS.openPerProject * 2),
    ),
  ).filter(
    ({ handoff }) =>
      handoff.doneWhen !== null && sourceIds.has(handoff.doneWhen.sourceId),
  ) as { ref: DocumentReference; handoff: Handoff }[];
}

/** What the evidence does to each waiting handoff, oldest evidence first. Pure. */
export function planEvidence(
  waiting: readonly { ref: DocumentReference; handoff: Handoff }[],
  events: readonly RecordEvent[],
  now: Date,
): { ref: DocumentReference; before: Handoff; after: Handoff }[] {
  const ordered = [...events].sort((a, b) => a.at.localeCompare(b.at));
  return waiting.flatMap(({ ref, handoff }) => {
    for (const event of ordered) {
      const after = closeOnEvidence(handoff, event, now);
      if (after) {
        return [{ ref, before: handoff, after }];
      }
    }
    return [];
  });
}

/** Names the evidence writes need, read before any write. */
export function evidencePeople(
  plan: readonly { after: Handoff }[],
): Promise<People> {
  return plan.length
    ? partyPeople(plan.map(({ after }) => after))
    : Promise.resolve({});
}

/** Write what the evidence did, with the lines a completed one leaves. */
export function writeEvidence(
  tx: Transaction,
  db: Firestore,
  plan: readonly { ref: DocumentReference; before: Handoff; after: Handoff }[],
  projectName: string,
  people: People,
  now: Date,
): void {
  for (const { ref, before, after } of plan) {
    tx.set(ref, after);
    if (justCompleted(before, after)) {
      const closer = after.history.at(-1)!.by;
      writeClosedLines(tx, db, after, projectName, closer, people, now);
    }
  }
}

/**
 * The pages open handoffs wait on at a site source, for its reader to check
 * beside the site itself. At most five.
 */
export async function pagesWaitingOn(
  db: Firestore,
  projectId: string,
  sourceId: string,
): Promise<string[]> {
  const open = parsed(
    await handoffs(db)
      .where("projectId", "==", projectId)
      .where("open", "==", true)
      .limit(HANDOFF_LIMITS.openPerProject)
      .get(),
  );
  const urls = new Set<string>();
  for (const { handoff } of open) {
    if (
      handoff.doneWhen?.kind === "page" &&
      handoff.doneWhen.sourceId === sourceId
    ) {
      urls.add(handoff.doneWhen.url);
    }
  }
  return [...urls].slice(0, 5);
}

/**
 * The issues and pull requests open handoffs wait on at a repository, for
 * its reader to look up, each since the first handoff that waits on it.
 */
export async function workWaitingOn(
  db: Firestore,
  projectId: string,
  sourceId: string,
): Promise<WaitedNumber[]> {
  const open = parsed(
    await handoffs(db)
      .where("projectId", "==", projectId)
      .where("open", "==", true)
      .limit(HANDOFF_LIMITS.openPerProject)
      .get(),
  );
  const found = new Map<string, WaitedNumber>();
  for (const { handoff } of open) {
    const { doneWhen, createdAt } = handoff;
    if (
      (doneWhen?.kind === "issue" || doneWhen?.kind === "merge") &&
      doneWhen.sourceId === sourceId
    ) {
      const { kind, number } = doneWhen;
      const key = `${kind}:${number}`;
      const since = found.get(key)?.since ?? createdAt;
      found.set(key, {
        kind,
        number,
        since: since < createdAt ? since : createdAt,
      });
    }
  }
  return [...found.values()];
}

/* Someone outside the project, with the private link and no account. */

const tokenPattern = /^[\w-]{32}$/u;

/** What the link's page shows and lets its holder do. */
export interface OutsideLinkRead {
  readonly id: string;
  readonly ask: string;
  readonly detail: string | null;
  readonly url: string | null;
  readonly askedBy: string;
  readonly name: string;
  readonly state: Handoff["state"];
  readonly closesWhen: string | null;
  readonly closedBy: HandoffClosedBy | null;
  readonly artifacts: Handoff["artifacts"];
  readonly createdAt: string;
  readonly history: readonly {
    readonly at: string;
    readonly state: Handoff["state"];
    readonly by: "you" | "asker" | "source";
    readonly message: string | null;
  }[];
  /** Whether it is theirs to move now. */
  readonly yours: boolean;
}

async function byToken(
  db: Firestore,
  token: string,
  tx?: Transaction,
): Promise<{ ref: DocumentReference; handoff: Handoff } | null> {
  if (!tokenPattern.test(token)) {
    return null;
  }
  const query = handoffs(db).where("to.linkHash", "==", sha256(token)).limit(1);
  const found = parsed(tx ? await tx.get(query) : await query.get())[0];
  return found ?? null;
}

function linkRead(handoff: Handoff, people: People): OutsideLinkRead {
  const to = handoff.to;
  return {
    id: handoff.id,
    ask: handoff.ask,
    detail: handoff.detail,
    url: handoff.url,
    askedBy: partyName(handoff.from, people),
    name: to.kind === "outside" ? to.name : "",
    state: handoff.state,
    closesWhen: handoff.doneWhen
      ? outsideDoneWhenWords(handoff.doneWhen)
      : null,
    closedBy: handoff.closedBy,
    artifacts: handoff.artifacts,
    createdAt: handoff.createdAt,
    history: handoff.history.map((move) => ({
      at: move.at,
      state: move.state,
      by:
        move.by.kind === "system" && move.by.job === HANDOFF_OUTSIDE_JOB
          ? "you"
          : move.by.kind === "source"
            ? "source"
            : "asker",
      // A source's words are the project's: blanked.
      message: move.by.kind === "source" ? null : move.message,
    })),
    yours:
      handoff.open &&
      (handoff.state === "submitted" || handoff.state === "working"),
  };
}

/** The handoff a private link opens, or null for one that never existed or is gone. */
export async function readByLink(
  db: Firestore,
  token: string,
): Promise<OutsideLinkRead | null> {
  const found = await byToken(db, token);
  if (!found) {
    return null;
  }
  const people = await readPeople(
    [partyHolder(found.handoff.from)].filter(
      (uid): uid is string => uid !== null,
    ),
  );
  return linkRead(found.handoff, people);
}

/** Someone with the private link says they're on it, asks, finishes with a link, or declines. */
export async function moveByLink(
  db: Firestore,
  token: string,
  move: HandoffOutsideMove,
  now: Date,
): Promise<OutsideLinkRead> {
  return db.runTransaction(async (tx) => {
    const found = await byToken(db, token, tx);
    if (!found) {
      throw new RecordRuleBroken("not-found", "This link isn't open");
    }
    const project = await loadProject(db, found.handoff.projectId, tx);
    const moved = await closeOnAccept(
      db,
      tx,
      found.ref,
      found.handoff,
      moveAsOutside(found.handoff, move, now),
      now,
    );
    const people = await partyPeople([moved]);
    tx.set(found.ref, moved);
    if (justCompleted(found.handoff, moved)) {
      writeClosedLines(
        tx,
        db,
        moved,
        project.name,
        moved.history.at(-1)!.by,
        people,
        now,
      );
    }
    return linkRead(moved, people);
  });
}

/**
 * Read inside a transaction before any write: the Project's open handoffs,
 * for `writeLeavingHandoffs` once membership changes.
 */
export async function readOpenHandoffs(
  db: Firestore,
  tx: Transaction,
  projectId: string,
) {
  return parsed(
    await tx.get(
      handoffs(db)
        .where("projectId", "==", projectId)
        .where("open", "==", true)
        .limit(HANDOFF_LIMITS.openPerProject * 2),
    ),
  );
}

/** Hands back or cancels what waited on each person who left. */
export function writeLeavingHandoffs(
  tx: Transaction,
  open: Awaited<ReturnType<typeof readOpenHandoffs>>,
  gone: readonly string[],
  members: RecordProject["members"],
  now: Date,
): number {
  let changed = 0;
  for (const { ref, handoff } of open) {
    let next: Handoff = handoff;
    for (const uid of gone) {
      next = afterLeaving(next, uid, members, now) ?? next;
    }
    if (next !== handoff) {
      tx.set(ref, next);
      changed += 1;
    }
  }
  return changed;
}

/**
 * A revoked key's open work goes to the person who held it. Each one is
 * read again in its own transaction, so a handoff moved or deleted since
 * the query is never overwritten or brought back.
 */
export async function handBackRevokedKey(
  db: Firestore,
  keyId: string,
  now: Date,
): Promise<number> {
  const open = await handoffs(db)
    .where("assignee", "==", `a:${keyId}`)
    .where("open", "==", true)
    .limit(500)
    .get();
  let changed = 0;
  for (const doc of open.docs) {
    const moved = await db.runTransaction(async (tx) => {
      const snap = await tx.get(doc.ref);
      const handoff = snap.exists
        ? handoffSchema.safeParse(snap.data()).data
        : undefined;
      const next = handoff ? afterKeyRevoked(handoff, keyId, now) : null;
      if (next) {
        tx.set(doc.ref, next);
      }
      return next !== null;
    });
    changed += Number(moved);
  }
  return changed;
}

/**
 * When an account is deleted: every handoff it asked for or was handed is
 * deleted, and its moves on anyone else's are kept without it. Run after it
 * has left its Projects, so open work was already handed on.
 */
export async function forgetHandoffsOf(
  db: Firestore,
  uid: string,
): Promise<number> {
  const named = parsed(
    await handoffs(db).where("involved", "array-contains", uid).get(),
  );
  let deleted = 0;
  for (let i = 0; i < named.length; i += 400) {
    const batch = db.batch();
    for (const { ref, handoff } of named.slice(i, i + 400)) {
      if (handoff.holders.includes(uid)) {
        batch.delete(ref);
        deleted += 1;
      } else {
        batch.set(ref, withoutMover(handoff, uid));
      }
    }
    await batch.commit();
  }
  return deleted;
}
