import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import type { PublishedEventRead } from "./publicReads";
import { resolvePublicSpaceProjection } from "./publicSpaces";

import { isPublicCohortSummary } from "@/cohorts/policy";
import {
  cohortDocument,
  createFirestoreCohortRepository,
} from "@/cohorts/repository";
import {
  sessionPublicationSchema,
  type SessionPublication,
} from "@/cohorts/sessions";
import { cachedPublicRead } from "@/lib/publicReadCache";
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

/** Only the request fields the publication check reads. */
interface AcceptedRequestEvidence {
  readonly requesterKind: string;
  readonly requesterId: string;
  readonly status: string;
  readonly expiresAt: string | null;
  readonly requestedStartsAt: string;
  readonly requestedEndsAt: string;
}

/**
 * A published session before time and Space checks. Only public meeting
 * fields are kept: agenda, location, and video link never enter the cache.
 */
interface CohortSessionCandidate {
  readonly cohort: {
    readonly id: string;
    readonly name: string;
    readonly slug: string | null;
    readonly convenerOrganizationId: string | null;
  };
  readonly publication: SessionPublication;
  readonly meeting: {
    readonly id: string;
    readonly title: string;
    readonly startsAt: string;
    readonly endsAt: string;
    readonly updatedAt: string;
  } | null;
  readonly request: AcceptedRequestEvidence | "missing" | "invalid" | null;
}

async function loadCohortSessionCandidates(
  db: Firestore,
): Promise<CohortSessionCandidate[]> {
  const repository = createFirestoreCohortRepository(db);
  const cohorts = (await repository.listCohorts()).filter(
    isPublicCohortSummary,
  );
  const groups = await Promise.all(
    cohorts.map(async (cohort) => {
      const [snapshot, meetings] = await Promise.all([
        cohortDocument(cohort.id, db).collection("sessionPublications").get(),
        repository.listMeetings(cohort.id),
      ]);
      return Promise.all(
        snapshot.docs.map(async (doc): Promise<CohortSessionCandidate> => {
          const publication = sessionPublicationSchema.parse(doc.data());
          const meeting =
            meetings.find(
              (item) =>
                item.id === publication.meetingId &&
                item.status === "scheduled",
            ) ?? null;
          let request: CohortSessionCandidate["request"] = null;
          if (meeting && publication.spaceId && publication.spaceRequestId) {
            const requestDoc = await spaceRequestCollection(
              publication.spaceId,
              db,
            )
              .doc(publication.spaceRequestId)
              .get();
            if (!requestDoc.exists) {
              request = "missing";
            } else {
              try {
                const accepted = parseSpaceUseRequest(requestDoc.data());
                request = {
                  requesterKind: accepted.requesterKind,
                  requesterId: accepted.requesterId,
                  status: accepted.status,
                  expiresAt: accepted.expiresAt,
                  requestedStartsAt: accepted.requestedStartsAt,
                  requestedEndsAt: accepted.requestedEndsAt,
                };
              } catch {
                request = "invalid";
              }
            }
          }
          return {
            cohort: {
              id: cohort.id,
              name: cohort.name,
              slug: cohort.slug,
              convenerOrganizationId: cohort.convenerOrganizationId ?? null,
            },
            publication,
            meeting: meeting
              ? {
                  id: meeting.id,
                  title: meeting.title,
                  startsAt: meeting.startsAt,
                  endsAt: meeting.endsAt,
                  updatedAt: meeting.updatedAt,
                }
              : null,
            request,
          };
        }),
      );
    }),
  );
  return groups.flat();
}

async function compileCohortSession(
  candidate: CohortSessionCandidate,
  now: () => number,
  resolveSpace: typeof resolvePublicSpaceProjection,
): Promise<PublishedEventRead | null> {
  const { cohort, publication, meeting } = candidate;
  if (!meeting || Date.parse(meeting.endsAt) <= now()) {
    return null;
  }
  const space = publication.spaceId
    ? await resolveSpace(publication.spaceId)
    : null;
  if (publication.spaceId && publication.spaceRequestId) {
    if (!space || candidate.request === "missing" || !candidate.request) {
      return null;
    }
    if (candidate.request === "invalid") {
      throw new Error("Space use request is invalid");
    }
    const accepted = candidate.request;
    if (
      accepted.requesterKind !== "cohort" ||
      accepted.requesterId !== cohort.id ||
      accepted.status !== "accepted" ||
      (accepted.expiresAt !== null &&
        Date.parse(accepted.expiresAt) <= now()) ||
      Date.parse(accepted.requestedStartsAt) > Date.parse(meeting.startsAt) ||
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
    venue: space?.displayName ?? "Location shared by host on registration",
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
    builderFit: null,
    checkedAt: meeting.updatedAt,
    detailPath: `/cohorts/${cohort.slug}#session-${meeting.id}`,
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
  };
}

/**
 * Deliberate session publication. Never copy private agenda, location, or
 * video link. The production database read is cached and tag-invalidated;
 * meeting end, request expiry, and Space publication are checked per call.
 */
export async function listPublishedCohortSessions(
  db: Firestore = adminDb,
  now: () => number = Date.now,
  resolveSpace: typeof resolvePublicSpaceProjection = resolvePublicSpaceProjection,
): Promise<PublishedEventRead[]> {
  const candidates =
    db === adminDb
      ? await cachedPublicRead("cohortSessions", () =>
          loadCohortSessionCandidates(adminDb),
        )
      : await loadCohortSessionCandidates(db);
  const events = await Promise.all(
    candidates.map((candidate) =>
      compileCohortSession(candidate, now, resolveSpace),
    ),
  );
  return events.filter((event): event is PublishedEventRead => event !== null);
}
