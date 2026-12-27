import "server-only";

import { recordProjectSchema } from "@buffalo/schema";
import type {
  Firestore,
  QueryDocumentSnapshot,
} from "firebase-admin/firestore";
import { z } from "zod";

import { ADDED_MAX, type AddedItem } from "./added";
import { RECORD_COLLECTIONS } from "./collectionsStore";
import { authorize, RecordRuleBroken, sha256, type ActorGrant } from "./core";
import { child, loadProject, projectRef } from "./store";

import { readEventContext } from "@/events/readContext";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import {
  addedPathSchema,
  aheadDay,
  aroundItemSchema,
  type AroundItem,
} from "@/listings/item";
import { type KeptNow, readKept } from "@/listings/kept";
import { resolveListing } from "@/listings/resolve";
import { todayIso } from "@/time/buffaloDate";
import { logger } from "@/utils/logger";

/*
 * What a project's people added to it (docs/product.md). It sits under
 * the project, so everyone on the project reads it, nobody else can, and
 * deleting the project deletes it. Who added a thing is not kept: nothing
 * here names a person, so an account can leave without touching it.
 */

const storedSchema = aroundItemSchema.extend({ addedAt: z.string() });
type StoredItem = z.infer<typeof storedSchema>;

const refOf = (db: Firestore, projectId: string, path: string) =>
  child(
    db,
    projectId,
    RECORD_COLLECTIONS.added,
    sha256(addedPathSchema.parse(path)).slice(0, 40),
  );

/** One stored row against its page now; null once its day has passed. */
function addedNow(
  stored: StoredItem,
  { now, missing }: KeptNow<AroundItem>,
  today: string,
): AddedItem | null {
  if (now) {
    // A weekly night rolling on to its next date hasn't moved.
    const moved =
      (stored.date !== null &&
        stored.date > today &&
        stored.date !== now.date) ||
      Boolean(stored.opensAt && now.opensAt && stored.opensAt !== now.opensAt);
    return {
      ...now,
      addedAt: stored.addedAt,
      state: moved ? "moved" : "open",
    };
  }
  if (stored.date !== null && stored.date < today) {
    return null;
  }
  return missing.state === "closed"
    ? { ...stored, state: "gone" }
    : { ...stored, state: "unchecked", seenAt: missing.seenAt };
}

/** Each stored row still ahead of the project, as its page has it now. */
async function stillAhead<Row extends { readonly stored: StoredItem }>(
  rows: readonly Row[],
  now: Date,
): Promise<Array<{ readonly row: Row; readonly item: AddedItem }>> {
  if (!rows.length) {
    return [];
  }
  const [current, jobs, events] = await Promise.all([
    resolveListing(
      rows.map(({ stored }) => stored.path),
      now,
    ),
    readJobsSnapshot(),
    readEventContext(),
  ]);
  const today = todayIso(now);
  return readKept(
    rows,
    ({ stored }) => ({ ...stored, keptAt: stored.addedAt }),
    ({ stored }) => current.get(stored.path) ?? null,
    now,
    { jobs, events },
  ).flatMap((kept) => {
    const item = addedNow(kept.row.stored, kept, today);
    return item ? [{ row: kept.row, item }] : [];
  });
}

const storedRows = (docs: readonly QueryDocumentSnapshot[]) =>
  docs.flatMap((doc) => {
    const stored = storedSchema.safeParse(doc.data()).data;
    return stored ? [{ doc, stored }] : [];
  });

const addedRows = async (db: Firestore, projectId: string) =>
  storedRows(
    (
      await projectRef(db, projectId)
        .collection(RECORD_COLLECTIONS.added)
        .limit(ADDED_MAX)
        .get()
    ).docs,
  );

const dayOf = (item: AddedItem) => aheadDay(item) ?? "9999";
/** Soonest first, then undated. */
const soonest = (a: AddedItem, b: AddedItem) =>
  dayOf(a).localeCompare(dayOf(b)) || a.title.localeCompare(b.title);

/** Everything on the project still ahead of it, soonest first, then undated. */
export async function readAdded(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  now: Date,
): Promise<AddedItem[]> {
  authorize(grant, await loadProject(db, projectId), "read");
  return (await stillAhead(await addedRows(db, projectId), now))
    .map(({ item }) => item)
    .sort(soonest);
}

/**
 * `readAdded` for many projects at once, by project. Each is authorized on
 * its own: one this grant may not read, or that didn't load, is left out and
 * never holds back the rest.
 */
export async function readAddedAcross(
  db: Firestore,
  grant: ActorGrant,
  projectIds: readonly string[],
  now: Date,
): Promise<Record<string, AddedItem[]>> {
  const ids = [...new Set(projectIds)];
  if (!ids.length) {
    return {};
  }
  const snaps = await db.getAll(...ids.map((id) => projectRef(db, id)));
  const loaded = await Promise.allSettled(
    snaps.map(async (snap) => {
      if (!snap.exists) {
        throw new RecordRuleBroken("not-found", "Project is unavailable");
      }
      authorize(grant, recordProjectSchema.parse(snap.data()), "read");
      return { id: snap.id, rows: await addedRows(db, snap.id) };
    }),
  );
  const read = loaded.flatMap((each) => {
    if (each.status === "fulfilled") {
      return [each.value];
    }
    if (!(each.reason instanceof RecordRuleBroken)) {
      logger.error("[added] one project didn't load", each.reason);
    }
    return [];
  });
  const added = Object.fromEntries(
    read.map(({ id }): [string, AddedItem[]] => [id, []]),
  );
  // Every project's rows against the listings in one pass.
  const rows = read.flatMap(({ id, rows: own }) =>
    own.map(({ stored }) => ({ id, stored })),
  );
  for (const { row, item } of await stillAhead(rows, now)) {
    added[row.id]?.push(item);
  }
  Object.values(added).forEach((items) => items.sort(soonest));
  return added;
}

/** The rows `readAdded` no longer shows, so nobody could take them off by hand. */
async function pastRows(
  docs: readonly QueryDocumentSnapshot[],
  now: Date,
): Promise<QueryDocumentSnapshot[]> {
  const rows = storedRows(docs);
  const ahead = new Set(
    (await stillAhead(rows, now)).map(({ row }) => row.doc.id),
  );
  return rows.filter(({ doc }) => !ahead.has(doc.id)).map(({ doc }) => doc);
}

/** Add what is on a page. Adding it twice keeps the first; a viewer can't. */
export async function addToProject(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  path: string,
  now: Date,
): Promise<void> {
  const ref = refOf(db, projectId, path);
  const item = (await resolveListing([path], now)).get(path);
  await db.runTransaction(async (tx) => {
    authorize(grant, await loadProject(db, projectId, tx), "record");
    if (!item) {
      throw new RecordRuleBroken("not-found", "That is no longer listed");
    }
    const held = await tx.get(
      projectRef(db, projectId)
        .collection(RECORD_COLLECTIONS.added)
        .limit(ADDED_MAX),
    );
    if (held.docs.some((doc) => doc.id === ref.id)) {
      return;
    }
    const past =
      held.docs.length >= ADDED_MAX ? await pastRows(held.docs, now) : [];
    if (held.docs.length - past.length >= ADDED_MAX) {
      throw new RecordRuleBroken(
        "invalid",
        `A project holds ${ADDED_MAX} things. Take one off first.`,
      );
    }
    past.forEach((doc) => tx.delete(doc.ref));
    tx.set(ref, {
      ...aroundItemSchema.parse(item),
      addedAt: now.toISOString(),
    });
  });
}

/** Take it off for everyone on the project. */
export async function takeOffProject(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  path: string,
): Promise<void> {
  authorize(grant, await loadProject(db, projectId), "record");
  await refOf(db, projectId, path).delete();
}
