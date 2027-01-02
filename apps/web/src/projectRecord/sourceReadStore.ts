import {
  commitDataSchema,
  sourceKindSchema,
  type EventInput,
  type RecordEvent,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { child, projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import { factLineSchema } from "./contracts";
import {
  authorize,
  contentHash,
  OUTSIDE_KINDS,
  sourceStandsBehind,
  storedEventId,
  type ActorGrant,
} from "./core";
import { readStoredEvent } from "./eventLogStore";
import { evidenceWriter, sourceFactsOf } from "./evidenceStore";
import { openWorkSchema } from "./openWork";
import { loadProject, readProjectSources } from "./store";

/*
 * What reading a project's sources keeps: the words each showed, which
 * commits agents helped with, and where the nightly read left off.
 */

/** The most events one sourced read returns: twelve busy weeks fit. */
const SOURCED_EVENTS_MAX = 5_000;

/**
 * Events of these kinds that happened since `since` and that a source the
 * project holds itself stands behind (`sourceStandsBehind`), oldest first.
 * What a person or agent typed never comes back.
 */
export async function readSourcedEvents(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  since: Date,
  kinds: ReadonlySet<RecordEvent["kind"]>,
): Promise<RecordEvent[]> {
  const { sources } = await readProjectSources(db, grant, projectId);
  const byId = new Map(sources.map((source) => [source.id, source]));
  const snap = await projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.events)
    .where("at", ">=", since.toISOString())
    .orderBy("at", "asc")
    .limit(SOURCED_EVENTS_MAX)
    .get();
  return snap.docs.flatMap((d) => {
    const event = readStoredEvent(d.data());
    return event &&
      kinds.has(event.kind) &&
      event.sourceId !== null &&
      sourceStandsBehind(event, byId.get(event.sourceId) ?? null) !== null
      ? [event]
      : [];
  });
}

/** Where the nightly read of every source left off. */
const READ_CURSORS = "recordReadCursors";

const sourceFactsSchema = z.object({
  sourceId: z.string(),
  kind: sourceKindSchema,
  readAt: z.string(),
  lines: z.array(factLineSchema).max(40),
  picture: z
    .object({ url: z.string().max(2048), source: z.string().max(2048) })
    .nullable(),
  /** The last numbers recorded as measures, so a night only writes a change. */
  values: z.record(z.string(), z.number()).default({}),
  /** A repository's open issues and pull requests, for the project's own people. */
  work: openWorkSchema.optional().catch(undefined),
});

export type SourceFacts = z.infer<typeof sourceFactsSchema>;

export async function writeSourceFacts(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  facts: SourceFacts,
): Promise<void> {
  // One transaction with the project, so a write that outlives it leaves nothing.
  await db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    authorize(grant, project, "record");
    evidenceWriter(tx, db, projectId).set(
      "facts",
      facts.sourceId,
      sourceFactsSchema.parse(facts),
    );
  });
}

/**
 * What each source showed in words, every line with its address. These are
 * public sources' own answers; the caller decides who may see the project.
 */
export async function readProjectFacts(
  db: Firestore,
  projectId: string,
): Promise<SourceFacts[]> {
  const snap = await sourceFactsOf(db, projectId).get();
  return snap.docs.flatMap((d) => {
    const facts = sourceFactsSchema.safeParse(d.data()).data;
    return facts ? [facts] : [];
  });
}

/**
 * A repository GitHub shows only through our GitHub App is private, so what
 * it says counts for the project's own people, as Stripe's does, and never
 * on a public page or in a team's table.
 */
export async function keepSourcePrivate(
  db: Firestore,
  projectId: string,
  sourceId: string,
): Promise<void> {
  await db.runTransaction(async (tx) => {
    // With the project gone there is nothing to keep private.
    await loadProject(db, projectId, tx);
    evidenceWriter(tx, db, projectId).merge("sources", sourceId, {
      countsPublicly: false,
    });
  });
}

/**
 * Adds which AI agents helped to commits a repository's own reader recorded
 * before the record kept that (12/14). Only a commit this same source wrote,
 * with no data yet and everything else it said unchanged, gains the agents
 * its message names; anything else is left as it is. Running it again
 * changes nothing. Returns how many commits it changed.
 */
export async function addCommitAgents(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  inputs: readonly EventInput[],
): Promise<number> {
  const commits = inputs.filter(
    (input) =>
      input.kind === "commit" && commitDataSchema.safeParse(input.data).success,
  );
  if (grant.actor.kind !== "source" || commits.length === 0) {
    return 0;
  }
  return db.runTransaction(async (tx) => {
    const project = await loadProject(db, projectId, tx);
    authorize(grant, project, "record");
    const refs = commits.map((input) =>
      child(
        db,
        projectId,
        RECORD_COLLECTIONS.events,
        storedEventId(projectId, grant.actor, input.clientId),
      ),
    );
    const snaps = await tx.getAll(...refs);
    const write = evidenceWriter(tx, db, projectId);
    let changed = 0;
    snaps.forEach((snap, index) => {
      const input = commits[index]!;
      const { data: _agents, ...without } = input;
      if (
        snap.exists &&
        snap.get("kind") === "commit" &&
        snap.get("data") === null &&
        snap.get("contentHash") === contentHash(without)
      ) {
        write.update("events", snap.id, {
          data: commitDataSchema.parse(input.data),
          contentHash: contentHash(input),
        });
        changed += 1;
      }
    });
    return changed;
  });
}

/**
 * Which of these events this actor already recorded, by clientId, with the
 * data each carries: how a dry run says what a write would add, writing nothing.
 */
export async function readRecordedByClientId(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  clientIds: readonly string[],
): Promise<Map<string, { readonly data: unknown }>> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  const found = new Map<string, { readonly data: unknown }>();
  for (let i = 0; i < clientIds.length; i += 200) {
    const chunk = clientIds.slice(i, i + 200);
    const snaps = await db.getAll(
      ...chunk.map((clientId) =>
        child(
          db,
          projectId,
          RECORD_COLLECTIONS.events,
          storedEventId(projectId, grant.actor, clientId),
        ),
      ),
    );
    snaps.forEach((snap, index) => {
      if (snap.exists) {
        found.set(chunk[index]!, { data: snap.get("data") ?? null });
      }
    });
  }
  return found;
}

/** Every project with a repository or a site attached, oldest id first. */
export async function listReadableProjectIds(db: Firestore): Promise<string[]> {
  const snap = await db.collection(RECORD_COLLECTIONS.sourceKeys).get();
  const ids = new Set<string>();
  for (const doc of snap.docs) {
    const key = String(doc.get("key") ?? "");
    if (
      key.startsWith("repo:github.com/") ||
      key.startsWith("site:") ||
      OUTSIDE_KINDS.some((kind) => key.startsWith(`${kind}:`))
    ) {
      ids.add(String(doc.get("projectId")));
    }
  }
  return [...ids].sort();
}

export async function readCursor(
  db: Firestore,
  name: string,
): Promise<string | null> {
  const snap = await db.collection(READ_CURSORS).doc(name).get();
  return (
    z.object({ after: z.string().nullable() }).safeParse(snap.data()).data
      ?.after ?? null
  );
}

export async function saveReadCursor(
  db: Firestore,
  name: string,
  after: string | null,
  now: Date,
): Promise<void> {
  await db
    .collection(READ_CURSORS)
    .doc(name)
    .set({ after, at: now.toISOString() });
}
