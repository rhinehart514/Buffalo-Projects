import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import type { PublishedEventRead } from "./publicReads";
import { resolvePublicSpaceProjection } from "./publicSpaces";

import {
  loadCohortSessionCandidates,
  type CohortSessionCandidate,
} from "@/cohorts/publicSessions";
import { cachedPublicRead } from "@/lib/publicReadCache";
import { adminDb } from "@/services/firebaseAdmin";
import { spaceRequestCoversCohortSession } from "@/spaces/requestAdmission";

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
    if (!spaceRequestCoversCohortSession(accepted, cohort.id, meeting, now())) {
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
