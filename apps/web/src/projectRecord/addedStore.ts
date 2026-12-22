import "server-only";

import type {
  Firestore,
  QueryDocumentSnapshot,
} from "firebase-admin/firestore";
import { z } from "zod";

import { ADDED_MAX, type AddedItem } from "./added";
import { RECORD_COLLECTIONS } from "./collectionsStore";
import { authorize, RecordRuleBroken, sha256, type ActorGrant } from "./core";
import { child, loadProject, projectRef } from "./store";

import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";
import {
  addedPathSchema,
  aroundItemSchema,
  type AroundItem,
} from "@/listings/item";
import { resolveListing } from "@/listings/resolve";
import { todayIso } from "@/time/buffaloDate";

/*
 * What a project's people added to it (docs/product.md, 12/21). It sits under
 * the project, so everyone on the project reads it, nobody else can, and
 * deleting the project deletes it. Who added a thing is not kept: nothing
 * here names a person, so an account can leave without touching it.
 */

const storedSchema = aroundItemSchema.extend({ addedAt: z.string() });

const refOf = (db: Firestore, projectId: string, path: string) =>
  child(
    db,
    projectId,
    RECORD_COLLECTIONS.added,
    sha256(addedPathSchema.parse(path)).slice(0, 40),
  );

/** One stored row against its page now; null once its day has passed. */
export function addedNow(
  stored: z.infer<typeof storedSchema>,
  now: AroundItem | null,
  today: string,
): AddedItem | null {
  if (now) {
    // A weekly night rolling on to its next date hasn't moved.
    const moved =
      stored.date !== null && stored.date > today && stored.date !== now.date;
    return {
      ...now,
      addedAt: stored.addedAt,
      state: moved ? "moved" : "open",
    };
  }
  if (
    (stored.date !== null && stored.date < today) ||
    isEmployerNameOptedOut(stored.organization)
  ) {
    return null;
  }
  return { ...stored, state: "gone" };
}

/** Everything on the project still ahead of it, soonest first, then undated. */
export async function readAdded(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  now: Date,
): Promise<AddedItem[]> {
  authorize(grant, await loadProject(db, projectId), "read");
  const snap = await projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.added)
    .limit(ADDED_MAX)
    .get();
  const stored = snap.docs.flatMap((doc) => {
    const row = storedSchema.safeParse(doc.data()).data;
    return row ? [row] : [];
  });
  const current = await resolveListing(
    stored.map((row) => row.path),
    now,
  );
  const today = todayIso(now);
  return stored
    .flatMap((row) => {
      const item = addedNow(row, current.get(row.path) ?? null, today);
      return item ? [item] : [];
    })
    .sort(
      (a, b) =>
        (a.date ?? "9999").localeCompare(b.date ?? "9999") ||
        a.title.localeCompare(b.title),
    );
}

/** The rows `readAdded` no longer shows, so nobody could take them off by hand. */
async function pastRows(
  docs: readonly QueryDocumentSnapshot[],
  now: Date,
): Promise<QueryDocumentSnapshot[]> {
  const rows = docs.flatMap((doc) => {
    const row = storedSchema.safeParse(doc.data()).data;
    return row ? [{ doc, row }] : [];
  });
  const current = await resolveListing(
    rows.map(({ row }) => row.path),
    now,
  );
  const today = todayIso(now);
  return rows
    .filter(({ row }) => !addedNow(row, current.get(row.path) ?? null, today))
    .map(({ doc }) => doc);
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
