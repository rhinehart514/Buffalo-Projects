import "server-only";

import {
  SHIP_LOG_COLLECTION,
  SHIP_LOG_LIMIT,
  normalizeLink,
  shipWeek,
  storedShipSchema,
  toShip,
  type Ship,
  type ShipSubmission,
} from "./shipLog";

import { buffaloToday } from "@/incubator/weeklyNight";
import { adminDb } from "@/services/firebaseAdmin";

/** The newest public ships. Hidden ones are filtered here, not in the query. */
export async function listShips(): Promise<Ship[]> {
  const snapshot = await adminDb
    .collection(SHIP_LOG_COLLECTION)
    .orderBy("createdAt", "desc")
    .limit(SHIP_LOG_LIMIT)
    .get();
  return snapshot.docs.flatMap((doc) => {
    const stored = storedShipSchema.safeParse(doc.data());
    return (stored.success && toShip(doc.id, stored.data)) || [];
  });
}

export async function addShip(
  submission: ShipSubmission,
  now = new Date(),
): Promise<Ship> {
  const reference = adminDb.collection(SHIP_LOG_COLLECTION).doc();
  const ship = {
    what: submission.what,
    name: submission.name || null,
    link: normalizeLink(submission.link),
    week: shipWeek(buffaloToday(now)),
    createdAt: now.toISOString(),
  };
  await reference.create({ ...ship, hidden: false });
  return { id: reference.id, ...ship };
}
