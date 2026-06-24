import { FieldValue } from "firebase-admin/firestore";

import { recordDiscoveryEvent } from "@/services/discoveryAnalyticsService";
import { adminDb } from "@/services/firebaseAdmin";

/**
 * Cohort waitlist — the capture behind the landing's "the first cohort is
 * forming" band. This is real interest going to a real place the founder reads
 * to assemble the first founder-run builder cohort. It is NOT a dead inbox: the
 * landing only ever promises a "forming" cohort and a single follow-up note,
 * and this write is what backs both. Same no-fabrication discipline as the
 * vouch surfaces — we store only what the builder typed, never a member count
 * or a "spots left" number the product can't honestly claim.
 *
 * Idempotent by email: the normalized address is the doc id, so re-submitting
 * updates the same row instead of spawning duplicates the founder has to
 * de-dupe by hand.
 */
export interface CohortWaitlistInput {
  email: string;
  /** Optional one-line "what you're building" — real cohort-selection signal. */
  building?: string;
}

export async function addCohortWaitlistEntry(
  input: CohortWaitlistInput,
): Promise<{ ok: true } | { ok: false; reason: "invalid_email" }> {
  const email = input.email.trim().toLowerCase();
  // Minimal shape check. The validation that actually matters is "can we reach
  // them"; a stricter regex rejects more valid addresses than it protects.
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, reason: "invalid_email" };
  }
  const building = input.building?.trim();

  // Email is the doc id (Firestore forbids "/" in ids) so a re-submit merges
  // onto the same row. createdAt is written every time; for a hand-read
  // waitlist that simplicity beats a read-before-write to preserve first-seen.
  const docId = email.replace(/\//g, "_");
  await adminDb
    .collection("cohortWaitlist")
    .doc(docId)
    .set(
      {
        email,
        ...(building ? { building } : {}),
        source: "landing",
        createdAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

  // Funnel: cohort interest captured. No PII in the analytics row — the email
  // already lives in the waitlist doc; here we keep only shape signal.
  await recordDiscoveryEvent("cohort_waitlist_signup", {
    source: "landing",
    hasNote: Boolean(building),
  });

  return { ok: true };
}
