import { z } from "zod";

import { diffRecords, type FieldChange } from "@/changes/diff";
import type { FirstSeenEntry } from "@/changes/firstSeen";
import { eventTimeChanged } from "@/events/eventTimeChanged";
import { eventIdDate } from "@/events/identity";
import { eventUrlKey } from "@/events/merge";
import type { EventSourceRecord } from "@/events/schema";

/** The fields that move, relocate, or cancel an event for someone planning to go. */
export const EVENT_FIELDS = {
  startDate: (event: EventSourceRecord) => event.startDate,
  dateOrCadence: (event: EventSourceRecord) => event.dateOrCadence,
  venue: (event: EventSourceRecord) => event.venue,
  status: (event: EventSourceRecord) => event.status,
};

export type EventFieldChange = FieldChange<typeof EVENT_FIELDS>;

export type EventChangeKind =
  | "moved"
  | "venue-changed"
  | "cancelled"
  | "status-changed";

/** An event leaves the artifact because it happened, or before it happened. */
export type EventRemovalReason = "ended" | "withdrawn";

export interface EventSummary {
  id: string;
  name: string;
  host: string;
  startDate: string | null;
  dateOrCadence: string;
  venue: string;
  status: string;
  sourceUrl: string;
  feedId: string | null;
}

export interface EventChangeSet {
  added: EventSummary[];
  removed: Array<{ event: EventSummary; reason: EventRemovalReason }>;
  changed: Array<{
    event: EventSummary;
    /** Differs from `event.id` when a feed event's dated id moved with it. */
    previousId: string;
    kinds: EventChangeKind[];
    fields: EventFieldChange[];
  }>;
}

export type EventIdentity = Pick<EventSourceRecord, "id" | "sourceUrl"> &
  Partial<Pick<EventSourceRecord, "host" | "name" | "venue">>;

/**
 * Just enough of any historical artifact to replay the first-seen ledger;
 * older artifacts predate fields the current schema requires.
 */
export const EventIdentityArtifactSchema = z.object({
  generatedAt: z.iso.datetime(),
  records: z.array(
    z.object({
      id: z.string(),
      sourceUrl: z.string(),
      host: z.string().optional(),
      name: z.string().optional(),
      venue: z.string().optional(),
    }),
  ),
});

/** Ids embed the date for feed events, so the event URL re-pairs a moved one. */
export const eventKey = (event: EventIdentity) => event.id;
export const eventRekey = (event: EventIdentity) =>
  eventUrlKey(event.sourceUrl);

/**
 * A ledger entry is history once its event left after the date its id names:
 * the event happened. History is never forgotten, so a series or host keeps
 * every past date it was listed with. An event withdrawn before its date is
 * not history and is forgotten like any removed record.
 */
export function eventEntryIsHistory(key: string, entry: FirstSeenEntry) {
  if (entry.ended) {
    return true;
  }
  const { date } = eventIdDate(key);
  return (
    date !== null &&
    entry.removedAt !== null &&
    date < entry.removedAt.slice(0, 10)
  );
}

export function summarizeEvent(event: EventSourceRecord): EventSummary {
  return {
    id: event.id,
    name: event.name,
    host: event.host,
    startDate: event.startDate,
    dateOrCadence: event.dateOrCadence,
    venue: event.venue,
    status: event.status,
    sourceUrl: event.sourceUrl,
    feedId: event.feedId,
  };
}

const CANCELLED = /cancel/i;

function kindsFor(fields: readonly EventFieldChange[]): EventChangeKind[] {
  const kinds = new Set<EventChangeKind>();
  for (const change of fields) {
    if (change.field === "startDate" || change.field === "dateOrCadence") {
      kinds.add("moved");
    } else if (change.field === "venue") {
      kinds.add("venue-changed");
    } else if (CANCELLED.test(change.after) && !CANCELLED.test(change.before)) {
      kinds.add("cancelled");
    } else {
      kinds.add("status-changed");
    }
  }
  return [...kinds];
}

/**
 * `asOfDate` is the newer artifact's date: a removed event dated before it
 * ended; one dated on or after it (or undated) was withdrawn by its source.
 */
export function diffEvents(
  before: readonly EventSourceRecord[],
  after: readonly EventSourceRecord[],
  asOfDate: string,
): EventChangeSet {
  const diff = diffRecords({
    before,
    after,
    key: eventKey,
    rekey: eventRekey,
    fields: EVENT_FIELDS,
    sameMeaning: {
      dateOrCadence: (old, now) =>
        !eventTimeChanged(old.dateOrCadence, now.dateOrCadence),
    },
  });
  return {
    added: diff.added.map(summarizeEvent),
    removed: diff.removed.map((event) => ({
      event: summarizeEvent(event),
      reason:
        event.startDate !== null && event.startDate < asOfDate
          ? "ended"
          : "withdrawn",
    })),
    changed: diff.changed.map((change) => ({
      event: summarizeEvent(change.after),
      previousId: change.previousKey,
      kinds: kindsFor(change.fields),
      fields: change.fields,
    })),
  };
}
