import {
  parseLocalEventTiming,
  type LocalEventTiming,
} from "@/events/eventTiming";
import {
  getPublicEvents,
  eventPath,
  eventUpcomingDate,
} from "@/events/publicIndex";
import { eventTopicsFor } from "@/events/topics";
import {
  readPublishedJobs,
  type PublishedOpeningRead,
} from "@/jobs/publicRead";
import type { PublicJobsEvidenceStatus } from "@/jobs/read";

export interface PublishedEventRead {
  readonly id: string;
  readonly seriesKey: string;
  readonly name: string;
  readonly host: string;
  readonly organizationId: string;
  readonly venue: string;
  readonly placeId: string | null;
  readonly audience: string;
  readonly type: string;
  readonly dateOrCadence: string;
  readonly startDate: string | null;
  readonly upcomingDate: string | null;
  readonly timing: LocalEventTiming | null;
  readonly isRecurring: boolean;
  readonly sourceId: string;
  readonly sourceUrl: string;
  readonly checkedAt: string;
  readonly detailPath: string;
  readonly imagePath: string | null;
  readonly imageAlt: string | null;
  readonly imageSourceUrl: string | null;
  /** Jev's builder-fit score, 0 to 3; null when unscored. Ranks, never shown. */
  readonly builderFit: number | null;
  /** The /events/topic/{slug} topics, by the same rules search_events uses. */
  readonly topics?: readonly string[];
}

export interface PublishedJobsEvidenceRead {
  readonly status: PublicJobsEvidenceStatus["status"];
  readonly checkedAt: string | null;
}

export interface PublishedBuffaloRead {
  readonly jobs: readonly PublishedOpeningRead[];
  readonly events: readonly PublishedEventRead[];
  readonly jobsEvidence: PublishedJobsEvidenceRead;
}

/**
 * Read already-published domain records through the application boundary.
 * This adapter exposes domain truth to queries without compiling a surface.
 */
export function readPublishedBuffalo(
  today: string,
  readAt: Date | string = today,
  publishedEvents = getPublicEvents(today),
): PublishedBuffaloRead {
  const publicJobs = readPublishedJobs(readAt);
  const jobs = publicJobs.jobs;
  const events = readPublishedEvents(today, publishedEvents);
  const evidence = publicJobs.evidence;
  return {
    jobs,
    events,
    jobsEvidence: { status: evidence.status, checkedAt: evidence.checkedAt },
  };
}

export function readPublishedEvents(
  today: string,
  publishedEvents = getPublicEvents(today),
): PublishedEventRead[] {
  return publishedEvents.map((event) => publishedEvent(event, today));
}

export function readPublishedEvent(
  id: string,
  today: string,
  publishedEvents: ReturnType<typeof getPublicEvents>,
): PublishedEventRead | null {
  const event = publishedEvents.find((candidate) => candidate.id === id);
  return event ? publishedEvent(event, today) : null;
}

function publishedEvent(
  event: ReturnType<typeof getPublicEvents>[number],
  today: string,
): PublishedEventRead {
  const upcomingDate = eventUpcomingDate(event, today);
  return {
    id: event.id,
    seriesKey: event.seriesId,
    name: event.name,
    host: event.organization.name,
    organizationId: event.organization.id,
    venue: event.place?.label ?? event.venue,
    placeId: event.place?.id ?? null,
    audience: event.audience,
    type: event.type,
    dateOrCadence: event.dateOrCadence,
    startDate: event.startDate,
    upcomingDate,
    timing: parseLocalEventTiming(event.dateOrCadence, upcomingDate),
    isRecurring: event.isRecurring,
    sourceId: event.source.id,
    sourceUrl: event.source.canonicalUrl,
    checkedAt: event.checkedAt,
    detailPath: eventPath(event),
    imagePath: event.imagePath,
    imageAlt: event.imageAlt,
    imageSourceUrl: event.imageSourceUrl,
    builderFit: event.builderFit ?? null,
    topics: eventTopicsFor(event).map(({ slug }) => slug),
  };
}
