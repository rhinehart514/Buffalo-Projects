import "server-only";

import { cohortInterestSubmissionSchema } from "@buffalo/schema";
import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { cohortInterestId } from "./interest";
import { COHORT_INTEREST_COLLECTION } from "./personalData";
import { activation, answeredDetails } from "./signupRecord";

import {
  doorHandler,
  type DoorDeclaration,
  type DoorIntentContext,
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

export const COHORT_DOOR = {
  kind: "cohortInterest",
  phrase: "hear about Tuesday nights",
  payload: cohortDoorPayloadSchema,
} as const satisfies DoorDeclaration;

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
  const address = email.trim().toLowerCase();
  const ref = db
    .collection(COHORT_INTEREST_COLLECTION)
    .doc(cohortInterestId(address));
  const details = answeredDetails(payload);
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
      ...activation(true),
      source: payload.source,
      planningTokenHash: FieldValue.delete(),
      unsubscribedAt: null,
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

export const cohortDoor = doorHandler(COHORT_DOOR, (payload, context) =>
  finishCohortDoor(payload, context),
);
