import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import { requireCohortAuthority } from "./authority";
import { cohortIdSchema, cohortMeetingSchema } from "./contracts";
import { CohortCapabilityError } from "./errors";
import { isPublicCohortSummary } from "./policy";
import { cohortDocument } from "./repository";
import {
  sessionPublicationSchema,
  sessionPublications,
  type SessionPublication,
} from "./sessionPublication";

import { adminDb } from "@/services/firebaseAdmin";
import { parseSpaceUseRequest } from "@/spaces/contracts";
import { spaceRequestCollection } from "@/spaces/repository";
import { spaceRequestCoversCohortSession } from "@/spaces/requestAdmission";

export async function publishCohortSession(
  cohortId: string,
  subjectId: string,
  input: SessionPublication | { meetingId: string; withdraw: true },
  db: Firestore = adminDb,
) {
  const meetingId = cohortIdSchema.parse(input.meetingId);
  await db.runTransaction(async (transaction) => {
    const { ref, cohort } = await requireCohortAuthority(
      transaction,
      db,
      cohortId,
      subjectId,
      { convener: true },
    );
    const meetingDoc = await transaction.get(
      ref.collection("meetings").doc(meetingId),
    );
    const target = sessionPublications(ref).doc(meetingId);
    if ("withdraw" in input) {
      transaction.delete(target);
      return;
    }
    const publication = sessionPublicationSchema.parse(input);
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
        !spaceRequestCoversCohortSession(
          accepted,
          cohortId,
          meeting,
          Date.now(),
        )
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

export async function listSessionPublications(
  cohortId: string,
  db: Firestore = adminDb,
): Promise<SessionPublication[]> {
  const snapshot = await sessionPublications(
    cohortDocument(cohortId, db),
  ).get();
  return snapshot.docs.map((doc) => sessionPublicationSchema.parse(doc.data()));
}
