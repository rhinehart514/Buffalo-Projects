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
import { cohortDocument, createFirestoreCohortRepository } from "./repository";

import type { PublishedEventRead } from "@/composition/publicReads";
import { resolvePublicSpaceProjection } from "@/composition/publicSpaces";
import { adminDb } from "@/services/firebaseAdmin";
import { parseSpaceUseRequest } from "@/spaces/contracts";
import { spaceRequestCollection } from "@/spaces/repository";

function localSessionTime(iso: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );
  return {
    date: `${values["year"]}-${values["month"]}-${values["day"]}`,
    minutes: Number(values["hour"]) * 60 + Number(values["minute"]),
  };
}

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

/** Deliberate session publication. Never copy private agenda, location, or video link. */
export async function listPublishedCohortSessions(): Promise<
  PublishedEventRead[]
> {
  const repository = createFirestoreCohortRepository();
  const cohorts = (await repository.listCohorts()).filter(
    isPublicCohortSummary,
  );
  const groups = await Promise.all(
    cohorts.map(async (cohort) => {
      const [snapshot, meetings] = await Promise.all([
        cohortDocument(cohort.id).collection("sessionPublications").get(),
        repository.listMeetings(cohort.id),
      ]);
      return Promise.all(
        snapshot.docs.map(async (doc): Promise<PublishedEventRead | null> => {
          const publication = sessionPublicationSchema.parse(doc.data());
          const meeting = meetings.find(
            (item) =>
              item.id === publication.meetingId &&
              item.status === "scheduled" &&
              Date.parse(item.endsAt) > Date.now(),
          );
          if (!meeting) {
            return null;
          }
          const space = publication.spaceId
            ? await resolvePublicSpaceProjection(publication.spaceId)
            : null;
          if (publication.spaceId && publication.spaceRequestId) {
            const request = await spaceRequestCollection(publication.spaceId)
              .doc(publication.spaceRequestId)
              .get();
            if (!space || !request.exists) {
              return null;
            }
            const accepted = parseSpaceUseRequest(request.data());
            if (
              accepted.requesterKind !== "cohort" ||
              accepted.requesterId !== cohort.id ||
              accepted.status !== "accepted" ||
              (accepted.expiresAt !== null &&
                Date.parse(accepted.expiresAt) <= Date.now()) ||
              Date.parse(accepted.requestedStartsAt) >
                Date.parse(meeting.startsAt) ||
              Date.parse(accepted.requestedEndsAt) < Date.parse(meeting.endsAt)
            ) {
              return null;
            }
          }
          const starts = new Date(meeting.startsAt);
          const localStart = localSessionTime(meeting.startsAt);
          const localEnd = localSessionTime(meeting.endsAt);
          const date = new Intl.DateTimeFormat("en-CA", {
            timeZone: "America/New_York",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          }).format(starts);
          return {
            id: `cohort-session:${cohort.id}:${meeting.id}`,
            seriesKey: `cohort:${cohort.id}`,
            name: meeting.title,
            host: cohort.name,
            organizationId: cohort.convenerOrganizationId ?? "",
            venue:
              space?.displayName ?? "Location shared by host on registration",
            placeId: space?.placeId ?? null,
            audience: publication.description,
            type: "Cohort session",
            dateOrCadence:
              starts.toLocaleString("en-US", {
                timeZone: "America/New_York",
                dateStyle: "medium",
                timeStyle: "short",
              }) + " Eastern",
            startDate: date,
            upcomingDate: date,
            timing: {
              startDate: localStart.date,
              endDate: localEnd.date,
              startMinutes: localStart.minutes,
              endMinutes: localEnd.minutes,
            },
            isRecurring: false,
            sourceId: `cohort:${cohort.id}`,
            sourceUrl: publication.registrationUrl,
            checkedAt: meeting.updatedAt,
            detailPath: `/cohorts/${cohort.slug}#session-${meeting.id}`,
            imagePath: null,
            imageAlt: null,
            imageSourceUrl: null,
            // Jev scores source-published events; cohort sessions are not.
            builderFit: null,
          };
        }),
      );
    }),
  );
  return groups
    .flat()
    .filter((event): event is PublishedEventRead => event !== null);
}
