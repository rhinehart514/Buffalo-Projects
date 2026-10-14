import "server-only";

import type { Firestore } from "firebase-admin/firestore";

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
  type ShipSubmission,
} from "./shipLog";

import { buffaloToday } from "@/incubator/weeklyNight";
import { adminDb } from "@/services/firebaseAdmin";

/** gRPC FAILED_PRECONDITION: the composite index is missing or building. */
const FAILED_PRECONDITION = 9;

function isMissingIndex(error: unknown): boolean {
  return (
    error instanceof Error &&
    "code" in error &&
    error.code === FAILED_PRECONDITION
  );
}

async function newestVisible(
  database: Firestore,
  collection: string,
  limit: number,
) {
  const newest = database.collection(collection).orderBy("createdAt", "desc");
  try {
    return await newest.where("hidden", "==", false).limit(limit).get();
  } catch (error) {
    if (!isMissingIndex(error)) {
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
  const ships = shipDocs.docs.flatMap((doc) => {
    const stored = storedShipSchema.safeParse(doc.data());
    return (stored.success && toShip(doc.id, stored.data)) || [];
  });
  const feedback = feedbackDocs.docs.flatMap((doc) => {
    const stored = storedFeedbackSchema.safeParse(doc.data());
    return (stored.success && toFeedback(doc.id, stored.data)) || [];
  });
  return attachFeedback(ships, feedback);
}

export async function addShip(
  submission: ShipSubmission,
  now = new Date(),
): Promise<Ship> {
  const reference = adminDb.collection(SHIP_LOG_COLLECTION).doc();
  const ship = {
    what: submission.what,
    ask: submission.ask || null,
    name: submission.name || null,
    link: normalizeLink(submission.link),
    week: shipWeek(buffaloToday(now)),
    createdAt: now.toISOString(),
  };
  await reference.create({ ...ship, hidden: false });
  return { id: reference.id, ...ship, feedback: [] };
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
