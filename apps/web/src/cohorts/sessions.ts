import "server-only";

import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { CohortCapabilityError } from "./capabilities";
import {
  cohortGrantSchema,
  cohortIdSchema,
  cohortMeetingSchema,
  cohortRecordSchema,
} from "./contracts";
import {
  hasExactCohortScopes,
  isGrantActive,
  isPublicCohortSummary,
} from "./policy";
import { cohortDocument } from "./repository";

import { adminDb } from "@/services/firebaseAdmin";
import { parseSpaceUseRequest } from "@/spaces/contracts";
import { spaceRequestCollection } from "@/spaces/repository";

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

export async function publishCohortSession(
  cohortId: string,
  subjectId: string,
  input: SessionPublication | { meetingId: string; withdraw: true },
  db: Firestore = adminDb,
) {
  const meetingId = cohortIdSchema.parse(input.meetingId);
  await db.runTransaction(async (transaction) => {
    const ref = cohortDocument(cohortId, db);
    const [parent, grants, meetingDoc] = await Promise.all([
      transaction.get(ref),
      transaction.get(ref.collection("grants")),
      transaction.get(ref.collection("meetings").doc(meetingId)),
    ]);
    if (
      !parent.exists ||
      !grants.docs.some((doc) => {
        const grant = cohortGrantSchema.parse(doc.data());
        return (
          grant.resourceId === cohortId &&
          grant.subjectId === subjectId &&
          grant.role === "convener" &&
          isGrantActive(grant) &&
          hasExactCohortScopes(grant)
        );
      })
    ) {
      throw new CohortCapabilityError("unavailable", "Cohort is unavailable");
    }
    const target = ref.collection("sessionPublications").doc(meetingId);
    if ("withdraw" in input) {
      transaction.delete(target);
      return;
    }
    const publication = sessionPublicationSchema.parse(input);
    const cohort = cohortRecordSchema.parse(parent.data());
    if (!isPublicCohortSummary(cohort) || !meetingDoc.exists) {
      throw new CohortCapabilityError(
        "invalid-input",
        "Publish the cohort summary and schedule a session first",
      );
    }
    const meeting = cohortMeetingSchema.parse(meetingDoc.data());
    if (
      meeting.status !== "scheduled" ||
      Date.parse(meeting.endsAt) <= Date.now()
    ) {
      throw new CohortCapabilityError(
        "invalid-input",
        "Only upcoming sessions can be published",
      );
    }
    if (publication.spaceId && publication.spaceRequestId) {
      const request = await transaction.get(
        spaceRequestCollection(publication.spaceId, db).doc(
          publication.spaceRequestId,
        ),
      );
      if (!request.exists) {
        throw new CohortCapabilityError(
          "invalid-input",
          "Space request is unavailable",
        );
      }
      const accepted = parseSpaceUseRequest(request.data());
      if (
        accepted.requesterKind !== "cohort" ||
        accepted.requesterId !== cohortId ||
        accepted.status !== "accepted" ||
        (accepted.expiresAt !== null &&
          Date.parse(accepted.expiresAt) <= Date.now()) ||
        Date.parse(accepted.requestedStartsAt) > Date.parse(meeting.startsAt) ||
        Date.parse(accepted.requestedEndsAt) < Date.parse(meeting.endsAt)
      ) {
        throw new CohortCapabilityError(
          "invalid-input",
          "The Space must accept a request covering this session",
        );
      }
    }
    transaction.set(target, publication);
  });
}
