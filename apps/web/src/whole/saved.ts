import "server-only";

import type { DocumentSnapshot, Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { KINDS } from "./model/projectKinds";
import {
  SAVED_MOST,
  savedStateSchema,
  type OwnProject,
  type SavedState,
  type WholeMine,
} from "./savedContract";

import type { SavedThing } from "@/account/personRead";
import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { RecordRuleBroken, type ActorGrant } from "@/projectRecord/core";
import {
  listEvents,
  projectsOf,
  readProjectSources,
} from "@/projectRecord/store";
import { todayIso } from "@/time/buffaloDate";

/**
 * builders/{uid}/whole/state { json, revision, savedAt }
 *
 * Under the person's own document, so nobody else's read reaches it and
 * deleting the account deletes it.
 */
const storedSchema = z.object({
  json: z.string(),
  revision: z.number().int().min(1),
});

const refOf = (db: Firestore, uid: string) =>
  db.collection("builders").doc(uid).collection("whole").doc("state");

/**
 * What a saved document holds; null when they never saved. One that can't be
 * read is our failure and is said as one: taken for empty, the next save
 * would write over their words.
 */
function heldIn(doc: DocumentSnapshot) {
  if (!doc.exists) {
    return null;
  }
  const stored = storedSchema.safeParse(doc.data());
  if (!stored.success) {
    throw new Error("The new app’s saved state can’t be read");
  }
  return stored.data;
}

function stateIn(json: string) {
  try {
    return savedStateSchema.parse(JSON.parse(json));
  } catch {
    throw new Error("The new app’s saved state can’t be read");
  }
}

async function readState(db: Firestore, uid: string) {
  const held = heldIn(await refOf(db, uid).get());
  return held
    ? { state: stateIn(held.json), revision: held.revision }
    : { state: null, revision: 0 };
}

/** The projects whose tools are read when the app opens. */
const READ_AT_ONCE = 12;
const SEEN_KINDS = new Map([
  ["commit", "push"],
  ["release", "live"],
  ["deploy", "live"],
] as const);

/** What the project's own tools reported, never what a person typed. */
async function seenOf(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
): Promise<OwnProject["seen"]> {
  const page = await listEvents(db, grant, projectId, { limit: 60 });
  return page.events.flatMap((event) => {
    const kind = new Map<string, "push" | "live">(SEEN_KINDS).get(event.kind);
    // A release can also be typed by a person or an agent; only a source saw one.
    return kind && event.url && event.actor.kind === "source"
      ? [
          {
            id: event.id,
            at: todayIso(new Date(event.at)),
            kind,
            what: event.title,
            raw: event.title,
            url: event.url,
          },
        ]
      : [];
  });
}

/** A project deleted while the list was being read is not a reason to fail. */
function noneIfGone(error: Error) {
  if (error instanceof RecordRuleBroken) {
    return null;
  }
  throw error;
}

/** What they kept here, beside the projects of theirs it can stand on. */
export async function readMine(
  db: Firestore,
  grant: ActorGrant,
): Promise<WholeMine> {
  const [saved, all] = await Promise.all([
    readState(db, grant.principalId),
    projectsOf(db, grant.principalId),
  ]);
  const newest = [...all].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
  const projects = await Promise.all(
    newest.map(async (project, index) => {
      const read = index < READ_AT_ONCE;
      const [sources, seen] = await Promise.all([
        read
          ? readProjectSources(db, grant, project.id).catch(noneIfGone)
          : null,
        read ? seenOf(db, grant, project.id).catch(noneIfGone) : null,
      ]);
      return {
        id: project.id,
        name: project.name,
        line: project.line,
        active: project.status !== "archived",
        revision: project.revision,
        repo: sources?.sources.find(({ kind }) => kind === "repo")?.url ?? null,
        seen: seen ?? [],
      };
    }),
  );
  return { ...saved, projects };
}

const ANSWERS = new Map([
  ["sent", "sent, no answer yet"],
  ["yes", "they said yes"],
  ["no", "they said no"],
  ["given", "handed over"],
]);

/** One of their things as their agent reads it: their words, never our filters. */
function asRead(state: SavedState, thing: SavedState["things"][number]) {
  const parts = thing.kin ? KINDS[thing.kin]?.parts : undefined;
  return {
    id: thing.id,
    said: thing.said,
    name: thing.name,
    for: thing.track,
    have: thing.have.map(
      (id) => parts?.find((part) => part.id === id)?.done ?? id,
    ),
    projectId: thing.project ?? null,
    stuck: state.stuck?.[thing.id] || null,
    sent: Object.entries(state.out)
      .filter(([key]) => key.startsWith(`${thing.id}/`))
      .map(([, out]) => ({
        what: out.title,
        to: out.org,
        on: out.at,
        state: ANSWERS.get(out.st) ?? out.st,
      })),
  } satisfies SavedThing;
}

export async function savedThings(
  db: Firestore,
  uid: string,
): Promise<SavedThing[]> {
  const { state } = await readState(db, uid);
  return state ? state.things.map((thing) => asRead(state, thing)) : [];
}

/** One more try than two windows and an agent saving at once need. */
const TRIES = 4;

/**
 * Changes one thing on their list, through the same save the site makes, and
 * gives it back as it now reads. `change` runs again on the newer list when
 * another window saved first, and says null when there is nothing to save.
 */
export async function changeThing(
  db: Firestore,
  uid: string,
  now: Date,
  change: (state: SavedState | null) => {
    readonly state: SavedState | null;
    readonly id: string;
  },
): Promise<SavedThing> {
  for (let left = TRIES; ; left -= 1) {
    const held = await readState(db, uid);
    const { state, id } = change(held.state);
    try {
      if (state) {
        await saveMine(db, uid, { from: held.revision, state }, now);
      }
      const list = state ?? held.state;
      const thing = list?.things.find((each) => each.id === id);
      if (!list || !thing) {
        throw new Error("What was saved isn’t on the list");
      }
      return asRead(list, thing);
    } catch (error) {
      const again =
        error instanceof RecordRuleBroken && error.code === "conflict";
      if (!again || left <= 1) {
        throw error;
      }
    }
  }
}

/** Keep it, unless another window saved since this one read. */
export async function saveMine(
  db: Firestore,
  uid: string,
  { from, state }: { from: number; state: NonNullable<WholeMine["state"]> },
  now: Date,
): Promise<{ revision: number }> {
  const json = JSON.stringify(state);
  if (Buffer.byteLength(json) > SAVED_MOST) {
    throw new RecordRuleBroken(
      "invalid",
      "That’s more than we can keep. Take something off your list first.",
    );
  }
  const ref = refOf(db, uid);
  return db.runTransaction(async (transaction) => {
    // Read inside the write, so a save can't land behind an account's deletion.
    const account = await transaction.get(db.collection("builders").doc(uid));
    if (!account.exists || isBuilderAccountDisabled(account.data() ?? {})) {
      throw new RecordRuleBroken("forbidden", "This account is closed.");
    }
    const revision = heldIn(await transaction.get(ref))?.revision ?? 0;
    if (revision !== from) {
      throw new RecordRuleBroken(
        "conflict",
        "Something changed in another window.",
      );
    }
    transaction.set(ref, {
      json,
      revision: revision + 1,
      savedAt: now.toISOString(),
    });
    return { revision: revision + 1 };
  });
}
