import type { DocumentReference } from "firebase-admin/firestore";
import { z } from "zod";

import { cohortIdSchema, type CohortMeetingV1 } from "./contracts";

export const sessionPublicationSchema = z
  .object({
    meetingId: cohortIdSchema,
    description: z.string().trim().min(1).max(2000),
    registrationUrl: z
      .string()
      .url()
      .max(2048)
      .refine((url) => /^https?:\/\//u.test(url)),
    spaceId: cohortIdSchema.nullable(),
    spaceRequestId: cohortIdSchema.nullable(),
  })
  .strict()
  .refine(
    (value) => Boolean(value.spaceId) === Boolean(value.spaceRequestId),
    "A Space publication requires an accepted request",
  );
export type SessionPublication = z.infer<typeof sessionPublicationSchema>;

export function sessionPublications(cohort: DocumentReference) {
  return cohort.collection("sessionPublications");
}
export function meetingInvalidatesPublication(
  current: CohortMeetingV1,
  updated: CohortMeetingV1,
): boolean {
  return (
    updated.title !== current.title ||
    updated.startsAt !== current.startsAt ||
    updated.endsAt !== current.endsAt ||
    updated.provider !== current.provider ||
    updated.location !== current.location ||
    updated.status !== "scheduled"
  );
}
