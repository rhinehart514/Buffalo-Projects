import "server-only";

import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  SHIP_FEEDBACK_COLLECTION,
  SHIP_FEEDBACK_LIMIT,
  SHIP_LOG_COLLECTION,
  SHIP_LOG_LIMIT,
  attachFeedback,
  normalizeLink,
  shipWeek,
  storedFeedbackSchema,
  storedShipSchema,
  toFeedback,
  toShip,
  type Feedback,
  type FeedbackSubmission,
  type Ship,
  type ShipAuthor,
  type ShipSubmission,
  withCurrentAuthors,
} from "./shipLog";

import { hydrateBuilderDocument } from "@/domain/builderHydration";
import { resolveBuilderPrivacy } from "@/domain/builderPrivacy";
import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { buffaloToday } from "@/incubator/weeklyNight";
import { adminDb } from "@/services/firebaseAdmin";

/** The verified Builder behind a profile ship; the handler resolves it. */
export interface ShipOwner {
  readonly uid: string;
  readonly handle: string;
  readonly name: string;
}

/** Enough for a profile; a person rarely ships more than once a week. */
export const PROFILE_SHIP_LIMIT = 50;

/** gRPC FAILED_PRECONDITION: the composite index is missing or building. */
const FAILED_PRECONDITION = 9;

const missingIndexError = z.object({ code: z.literal(FAILED_PRECONDITION) });

async function newestVisible(
  database: Firestore,
  collection: string,
  limit: number,
) {
  const newest = database.collection(collection).orderBy("createdAt", "desc");
  try {
    return await newest.where("hidden", "==", false).limit(limit).get();
  } catch (error) {
    if (!missingIndexError.safeParse(error).success) {
      throw error;
    }
    console.warn(
      `${collection}: hidden + createdAt index missing; filtering in code`,
    );
    return newest.limit(limit).get();
  }
}

/**
 * The newest public ships with their feedback. Hidden documents are excluded
 * in the query (hidden + createdAt composite index), so hiding spam frees its
 * slot in the 300/1500 windows instead of pushing real posts out. Every
 * document has been created with `hidden: false`; toShip/toFeedback still
 * drop anything hidden as a second check.
 *
 * Until that index is deployed Firestore rejects the filtered query with
 * FAILED_PRECONDITION; the page then falls back to the unfiltered newest
 * window rather than failing to load.
 */
export async function listShips(
  database: Firestore = adminDb,
): Promise<Ship[]> {
  const [shipDocs, feedbackDocs] = await Promise.all([
    newestVisible(database, SHIP_LOG_COLLECTION, SHIP_LOG_LIMIT),
    newestVisible(database, SHIP_FEEDBACK_COLLECTION, SHIP_FEEDBACK_LIMIT),
  ]);
  const ownerOf = new Map<string, string>();
  const ships = shipDocs.docs.flatMap((doc) => {
    const stored = storedShipSchema.safeParse(doc.data());
    if (!stored.success) {
      return [];
    }
    if (stored.data.ownerId) {
      ownerOf.set(doc.id, stored.data.ownerId);
    }
    return toShip(doc.id, stored.data) ?? [];
  });
  const feedback = feedbackDocs.docs.flatMap((doc) => {
    const stored = storedFeedbackSchema.safeParse(doc.data());
    return (stored.success && toFeedback(doc.id, stored.data)) || [];
  });
  const authors = await currentPublicAuthors([...ownerOf.values()], database);
  return withCurrentAuthors(attachFeedback(ships, feedback), ownerOf, authors);
}

/**
 * The current handle and name of each Builder whose profile is public right
 * now. Fails closed: if the lookup breaks, no ship shows an author.
 */
export async function currentPublicAuthors(
  uids: readonly string[],
  database: Firestore = adminDb,
): Promise<Map<string, ShipAuthor>> {
  const authors = new Map<string, ShipAuthor>();
  const unique = [...new Set(uids)];
  if (unique.length === 0) {
    return authors;
  }
  try {
    const builders = database.collection("builders");
    const snaps = await database.getAll(
      ...unique.map((uid) => builders.doc(uid)),
    );
    for (const snap of snaps) {
      if (!snap.exists) {
        continue;
      }
      const builder = hydrateBuilderDocument(snap.id, snap.data());
      const name = builder.name?.trim();
      if (
        builder.handle &&
        name &&
        !isBuilderAccountDisabled(builder) &&
        resolveBuilderPrivacy(builder.privacy) === "public"
      ) {
        authors.set(snap.id, { handle: builder.handle, name });
      }
    }
  } catch (error) {
    console.error("[shipped] author check failed; hiding authors", error);
    authors.clear();
  }
  return authors;
}

/**
 * One Builder's visible ships, newest first, for their profile. Filters on
 * the owner alone and sorts here, so no composite index is needed.
 */
export async function listShipsByOwner(
  uid: string,
  database: Firestore = adminDb,
): Promise<Ship[]> {
  const docs = await database
    .collection(SHIP_LOG_COLLECTION)
    .where("ownerId", "==", uid)
    .limit(PROFILE_SHIP_LIMIT * 2)
    .get();
  const ships = docs.docs
    .flatMap((doc) => {
      const stored = storedShipSchema.safeParse(doc.data());
      return (stored.success && toShip(doc.id, stored.data)) || [];
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, PROFILE_SHIP_LIMIT);
  return attachFeedback(ships, await feedbackFor(ships, database));
}

/** Firestore caps an `in` filter at 30 values. */
const IN_FILTER_MAX = 30;

/** Visible replies on these ships, for the reply counts a profile shows. */
async function feedbackFor(
  ships: readonly Ship[],
  database: Firestore,
): Promise<Feedback[]> {
  const ids = ships.map((ship) => ship.id);
  const chunks: string[][] = [];
  for (let start = 0; start < ids.length; start += IN_FILTER_MAX) {
    chunks.push(ids.slice(start, start + IN_FILTER_MAX));
  }
  const snapshots = await Promise.all(
    chunks.map((chunk) =>
      database
        .collection(SHIP_FEEDBACK_COLLECTION)
        .where("shipId", "in", chunk)
        .get(),
    ),
  );
  return snapshots.flatMap((snapshot) =>
    snapshot.docs.flatMap((doc) => {
      const stored = storedFeedbackSchema.safeParse(doc.data());
      return (stored.success && toFeedback(doc.id, stored.data)) || [];
    }),
  );
}

export async function addShip(
  submission: ShipSubmission,
  owner: ShipOwner | null = null,
  now = new Date(),
): Promise<Ship> {
  const reference = adminDb.collection(SHIP_LOG_COLLECTION).doc();
  const ship = {
    what: submission.what,
    ask: submission.ask || null,
    name: owner ? owner.name : submission.name || null,
    link: normalizeLink(submission.link),
    week: shipWeek(buffaloToday(now)),
    createdAt: now.toISOString(),
  };
  await reference.create({
    ...ship,
    hidden: false,
    ownerId: owner?.uid ?? null,
    authorHandle: owner?.handle ?? null,
    authorName: owner?.name ?? null,
  });
  return {
    id: reference.id,
    ...ship,
    author: owner ? { handle: owner.handle, name: owner.name } : null,
    feedback: [],
  };
}

/** Saves a reply, or returns null when the ship is missing or hidden. */
export async function addFeedback(
  submission: FeedbackSubmission,
  now = new Date(),
): Promise<Feedback | null> {
  const ship = await adminDb
    .collection(SHIP_LOG_COLLECTION)
    .doc(submission.shipId)
    .get();
  const stored = storedShipSchema.safeParse(ship.data());
  if (!ship.exists || !stored.success || stored.data.hidden) {
    return null;
  }
  const reference = adminDb.collection(SHIP_FEEDBACK_COLLECTION).doc();
  const reply = {
    shipId: submission.shipId,
    text: submission.text,
    name: submission.name || null,
    createdAt: now.toISOString(),
  };
  await reference.create({ ...reply, hidden: false });
  return { id: reference.id, ...reply };
}
