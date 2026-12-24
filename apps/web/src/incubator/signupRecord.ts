import {
  cohortInterestSubmissionSchema,
  type CohortInterestSubmission,
} from "@buffalo/schema";
import { FieldValue } from "firebase-admin/firestore";

/** The optional answers a signup can carry, saved and wiped as one set. */
export const DETAIL_FIELDS = cohortInterestSubmissionSchema
  .omit({ email: true, communicationConsent: true })
  .keyof().options;

type SignupDetails = Pick<
  CohortInterestSubmission,
  (typeof DETAIL_FIELDS)[number]
>;

/** The answers this submission gave; one left out never erases a saved one. */
export function answeredDetails(submission: SignupDetails) {
  return Object.fromEntries(
    DETAIL_FIELDS.flatMap((field) =>
      submission[field] === undefined ? [] : [[field, submission[field]]],
    ),
  );
}

/** What the mailbox owner's yes changes, from the emailed link or the door. */
export function activation(consented: boolean) {
  const now = FieldValue.serverTimestamp();
  return {
    status: "active",
    communicationConsent: consented,
    communicationConsentAt: now,
    communicationConsentRequested: FieldValue.delete(),
    communicationConsentRequestedAt: FieldValue.delete(),
    updatedAt: now,
  };
}
