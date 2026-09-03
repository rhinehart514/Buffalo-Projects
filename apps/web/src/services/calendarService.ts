import { FieldValue, type Firestore } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";

interface CalendarCredentials {
  googleCalendarRefreshToken?: string;
  googleCalendarConnectedAt?: string;
  googleCalendarEmail?: string;
}

function builderRef(builderId: string, db: Firestore) {
  return db.collection("builders").doc(builderId);
}

/**
 * Read legacy Calendar connection metadata so an owner can see and remove a
 * stored credential. Calendar import automation is intentionally not exposed.
 */
export async function getCalendarCredentials(
  builderId: string,
  db: Firestore = adminDb,
): Promise<CalendarCredentials | null> {
  const snap = await builderRef(builderId, db).get();
  if (!snap.exists) {
    return null;
  }
  const data = snap.data() as CalendarCredentials | undefined;
  if (!data?.googleCalendarRefreshToken) {
    return null;
  }
  return {
    googleCalendarRefreshToken: data.googleCalendarRefreshToken,
    googleCalendarConnectedAt: data.googleCalendarConnectedAt,
    googleCalendarEmail: data.googleCalendarEmail,
  };
}

/** Remove a legacy Calendar credential from the owner's builder record. */
export async function clearCalendarCredentials(
  builderId: string,
  db: Firestore = adminDb,
): Promise<void> {
  await builderRef(builderId, db).update({
    googleCalendarRefreshToken: FieldValue.delete(),
    googleCalendarConnectedAt: FieldValue.delete(),
    googleCalendarEmail: FieldValue.delete(),
    lastActiveAt: FieldValue.serverTimestamp(),
  });
}
