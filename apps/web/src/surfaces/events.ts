import type { PublishedEvent } from "@/events/schema";
import { eventPath } from "@/lib/pagePaths";

export interface EventObjectViewModel {
  readonly kind: "event-object";
  readonly name: string;
  readonly host: string;
  readonly venue: string;
  readonly dateOrCadence: string;
  readonly audience: string;
  readonly type: string;
  readonly status: string;
  readonly checkedAt: string;
  readonly occurrenceDates: readonly string[];
  readonly detailPath: string;
  readonly imagePath: string | null;
  readonly imageAlt: string | null;
  readonly sourceLabel: string;
  readonly sourceUrl: string;
  readonly continuationUrl: string | null;
}

/** What an event's own page shows: the published record, labeled for people. */
export function eventView(event: PublishedEvent): EventObjectViewModel {
  return {
    kind: "event-object",
    name: event.name,
    host: event.host,
    venue: event.venue,
    dateOrCadence: event.dateOrCadence,
    audience: event.audience,
    type: event.type,
    status: event.status,
    checkedAt: event.checkedAt,
    occurrenceDates: event.occurrenceDates,
    detailPath: eventPath(event.id),
    imagePath: event.imagePath,
    imageAlt: event.imageAlt,
    sourceLabel: event.source.ownerName,
    sourceUrl: event.source.canonicalUrl,
    continuationUrl: event.sourceUrl ?? null,
  };
}
