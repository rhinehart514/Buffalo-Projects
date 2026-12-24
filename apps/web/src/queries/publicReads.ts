import {
  parseLocalEventTiming,
  type LocalEventTiming,
} from "@/events/eventTiming";
import { recurringEventKey } from "@/events/identity";
import { eventUpcomingDate, type EventsRead } from "@/events/publicIndex";
import { lastEventContext } from "@/events/readContext";
import type { PublishedEvent } from "@/events/schema";
import { eventTopicsFor } from "@/events/topics";
import { lastJobsSnapshot } from "@/jobs/jobsSnapshot";
import {
  readPublishedJobs,
  type PublishedOpeningRead,
} from "@/jobs/publicRead";
import type { PublishedJobsSnapshot } from "@/jobs/publishedSnapshot";
import type { PublicJobsEvidenceStatus } from "@/jobs/read";
import { eventPath } from "@/lib/pagePaths";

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
export function publishedBuffalo(
  jobs: PublishedJobsSnapshot,
  events: EventsRead,
  readAt: Date | string = events.today,
): PublishedBuffaloRead {
  const published = readPublishedJobs(readAt, jobs);
  const { status, checkedAt } = published.evidence;
  return {
    jobs: published.jobs,
    events: readPublishedEvents(events),
    jobsEvidence: { status, checkedAt },
  };
}

/**
 * The same read of what this instance last loaded, for
 * app/api/interest/matches/handler.ts, which still asks without loading.
 * Everything else loads first and calls `publishedBuffalo`.
 */
export function readPublishedBuffalo(today: string): PublishedBuffaloRead {
  return publishedBuffalo(lastJobsSnapshot(), lastEventContext(today));
}

export function readPublishedEvents({
  today,
  events,
}: EventsRead): PublishedEventRead[] {
  return events.map((event) => publishedEvent(event, today));
}

function publishedEvent(
  event: PublishedEvent,
  today: string,
): PublishedEventRead {
  const upcomingDate = eventUpcomingDate(event, today);
  return {
    id: event.id,
    seriesKey: recurringEventKey(event),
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
    detailPath: eventPath(event.id),
    imagePath: event.imagePath,
    imageAlt: event.imageAlt,
    imageSourceUrl: event.imageSourceUrl,
    builderFit: event.builderFit ?? null,
    topics: eventTopicsFor(event).map(({ slug }) => slug),
  };
}
