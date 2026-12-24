import "server-only";

import { cohortInterestSubmissionSchema } from "@buffalo/schema";
import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { cohortInterestId } from "./interest";
import { COHORT_INTEREST_COLLECTION } from "./personalData";

import type {
  DoorIntentContext,
  DoorIntentHandler,
} from "@/emailDoor/contracts";
import { adminDb } from "@/services/firebaseAdmin";

/**
 * Cohort interest through the email door: the choices and optional planning
 * answers the form collected, minus the address, which is the one the person
 * signed in with. The consent tick stays on the form; `communicationConsent`
 * must be true or nothing is saved.
 */
export const cohortDoorPayloadSchema = cohortInterestSubmissionSchema
  .omit({ email: true })
  .extend({
    source: z.enum(["open_cohorts_landing", "map_search"]),
  });

const DETAIL_FIELDS = [
  "exploration",
  "accessNeeds",
  "name",
  "experience",
  "participation",
  "availability",
  "groups",
] as const;

/**
 * Record a confirmed cohort signup. Opening the sign-in link proves the
 * mailbox, so this is the same state `confirmCohortInterest` reaches (active,
 * with consent recorded) without a second email. Idempotent; an address that
 * unsubscribed stays suppressed, as it always has.
 */
export async function finishCohortDoor(
  payload: z.output<typeof cohortDoorPayloadSchema>,
  { email }: DoorIntentContext,
  db: Firestore = adminDb,
): Promise<{ said: string }> {
  const { source, ...submission } = payload;
  const address = email.trim().toLowerCase();
  const ref = db
    .collection(COHORT_INTEREST_COLLECTION)
    .doc(cohortInterestId(address));
  const details = Object.fromEntries(
    DETAIL_FIELDS.flatMap((field) =>
      submission[field] === undefined ? [] : [[field, submission[field]]],
    ),
  );
  return db.runTransaction(async (transaction) => {
    const existing = await transaction.get(ref);
    const status = existing.data()?.["status"] as string | undefined;
    const now = FieldValue.serverTimestamp();
    if (status === "unsubscribed") {
      return {
        said: "You unsubscribed from this list before, so it stays off.",
      };
    }
    if (status === "active") {
      if (Object.keys(details).length > 0) {
        transaction.update(ref, { ...details, updatedAt: now });
      }
      return { said: "You're already signed up for Tuesday night updates." };
    }
    const record = {
      email: address,
      ...details,
      source,
      status: "active",
      communicationConsent: true,
      communicationConsentAt: now,
      communicationConsentRequested: FieldValue.delete(),
      communicationConsentRequestedAt: FieldValue.delete(),
      planningTokenHash: FieldValue.delete(),
      unsubscribedAt: null,
      updatedAt: now,
    };
    transaction.set(
      ref,
      existing.exists ? record : { ...record, createdAt: now },
      {
        merge: true,
      },
    );
    return { said: "You're signed up. We'll email you about Tuesday nights." };
  });
}

/** The registered handler: validates the payload from the link, then finishes. */
export const cohortDoor: DoorIntentHandler = (payload, context) =>
  cohortDoorPayloadSchema
    .parseAsync(payload)
    .then((valid) => finishCohortDoor(valid, context));
