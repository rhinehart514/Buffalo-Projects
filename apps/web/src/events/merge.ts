import type { FeedParseResult } from "./feedResult";
import type { EventFeed } from "./feeds";
import {
  eventOccurrence,
  eventSchedule,
  occurrenceIsUpcoming,
} from "./occurrence";
import type { FeedCompleteness } from "./readerContract";
import type { EventFeedRunReport } from "./refreshReport";
import type { EventSourceRecord } from "./schema";
import { isVenueUnknown } from "./venues";

import { shrankPast, type ShrinkLimit } from "@/changes/shrink";
import { addDays as calendarAddDays, todayIso } from "@/time/buffaloDate";

/** Even one listed event is judged: a feed that reads empty is doubted. */
const FEED_LIMIT: ShrinkLimit = { share: 0.3, minimum: 1 };

export interface FeedAttempt {
  feed: EventFeed;
  attemptedAt: string;
  outcome:
    | { ok: true; result: FeedParseResult; completeness?: FeedCompleteness }
    | {
        ok: false;
        error: string;
        skipped?: boolean;
        /** What a skipped "classify" feed saw before it stopped. */
        seen?: { observed: number; pending: number };
      };
}

export interface FeedRun extends EventFeedRunReport {
  completeness?: FeedCompleteness;
  attemptedAt: string;
  outOfScope: number;
  cancelled: number;
  past: number;
  /** "classify" feeds: rejected by the Jev relevance gate. */
  notRelevant: number;
  /** "classify" feeds: unsure under the gate, held for a person to review. */
  awaitingReview: number;
  /** "classify" feeds: events with no Jev decision (Jev unavailable). */
  awaitingClassification: number;
}

/** Collapses host aliases and tracking noise so one event has one URL key. */
export function eventUrlKey(value: string): string {
  const url = new URL(value);
  const host = url.hostname
    .replace(/^www\./, "")
    .replace(/^lu\.ma$/, "luma.com");
  return `${host}${url.pathname.replace(/\/+$/, "")}`.toLowerCase();
}

/**
 * Feed records are the source of truth for name, date, venue, and status. A
 * curated row for the same event keeps its id (so public URLs stay stable) and
 * its reviewed host, family, type, audience, and image. An empty feed venue
 * or placeholder venue means the feed is silent (Meetup omits LOCATION and the
 * event page was unreadable), so the curated venue stays.
 */
export function overlay(
  feedRecord: EventSourceRecord,
  curated: EventSourceRecord,
): EventSourceRecord {
  return {
    ...feedRecord,
    venue:
      isVenueUnknown(feedRecord.venue) && curated.venue
        ? curated.venue
        : feedRecord.venue,
    id: curated.id,
    host: curated.host,
    eventFamily: curated.eventFamily,
    type: curated.type,
    audience: curated.audience,
    imagePath: curated.imagePath,
    imageAlt: curated.imageAlt,
    imageSourceUrl: curated.imageSourceUrl,
    // The feed's own words win; a feed that states none keeps the curated one.
    description: feedRecord.description ?? curated.description ?? null,
  };
}

export function mergeEventRecords(input: {
  curated: readonly EventSourceRecord[];
  attempts: readonly FeedAttempt[];
  previous: readonly EventSourceRecord[];
}): { records: EventSourceRecord[]; runs: FeedRun[] } {
  // Page sources link every event to the page itself, so an event is its URL
  // plus its date; a URL on its own identifies an event only when no other
  // curated row shares it.
  const urlCounts = new Map<string, number>();
  for (const record of input.curated) {
    const key = eventUrlKey(record.sourceUrl);
    urlCounts.set(key, (urlCounts.get(key) ?? 0) + 1);
  }
  const curatedByKey = new Map<string, EventSourceRecord>();
  for (const record of input.curated) {
    const url = eventUrlKey(record.sourceUrl);
    curatedByKey.set(`${url}|${record.startDate}`, record);
    if (urlCounts.get(url) === 1) {
      curatedByKey.set(url, record);
    }
  }
  const claimedCurated = new Set<string>();
  const seenEvents = new Set<string>();
  const ids = new Set(input.curated.map((record) => record.id));
  const feedRecords: EventSourceRecord[] = [];
  const runs: FeedRun[] = [];

  for (const attempt of input.attempts) {
    const { feed } = attempt;
    const base = {
      feedId: feed.id,
      organization: feed.organization,
      attemptedAt: attempt.attemptedAt,
    };
    let records: readonly EventSourceRecord[];
    const today = todayIso(new Date(attempt.attemptedAt));
    const previousUpcoming = input.previous.filter(
      (record) => record.feedId === feed.id && isUpcoming(record, today),
    );
    if (attempt.outcome.ok) {
      const { result } = attempt.outcome;
      // Meetup and Luma drop an event from their export once it starts, so
      // today's events are not counted as missing from a fresh read.
      const expected = previousUpcoming.filter((record) =>
        isUpcoming(record, calendarAddDays(today, 1)),
      ).length;
      const suspiciousDrop = shrankPast(
        expected,
        result.records.length,
        FEED_LIMIT,
      );
      // A healthy read stamps its records; retained ones keep their last read.
      const fresh = result.records.map((record) => ({
        ...record,
        sourceCheckedAt: attempt.attemptedAt,
      }));
      records = suspiciousDrop ? retainMissing(previousUpcoming, fresh) : fresh;
      runs.push({
        ...base,
        status: suspiciousDrop ? "retained" : "healthy",
        observed:
          result.records.length +
          result.notRelevantCount +
          result.awaitingReviewCount,
        published: 0,
        outOfScope: result.outOfScopeCount,
        cancelled: result.cancelledCount,
        past: result.pastCount,
        notRelevant: result.notRelevantCount,
        awaitingReview: result.awaitingReviewCount,
        awaitingClassification: 0,
        rejected: result.rejected,
        reason: suspiciousDrop
          ? `feed count fell from ${previousUpcoming.length} upcoming records to ${result.records.length}; retained previous records`
          : null,
      });
    } else {
      records = previousUpcoming;
      runs.push({
        ...base,
        status:
          records.length > 0
            ? "retained"
            : attempt.outcome.skipped
              ? "skipped"
              : "failed",
        observed: attempt.outcome.seen?.observed ?? 0,
        published: 0,
        outOfScope: 0,
        cancelled: 0,
        past: 0,
        notRelevant: 0,
        awaitingReview: 0,
        awaitingClassification: attempt.outcome.seen?.pending ?? 0,
        rejected: [],
        reason: attempt.outcome.error,
      });
    }

    const run = runs[runs.length - 1]!;
    if (
      attempt.outcome.ok &&
      attempt.outcome.completeness?.kind === "partial"
    ) {
      run.completeness = attempt.outcome.completeness;
    }
    for (const record of records) {
      const url = eventUrlKey(record.sourceUrl);
      const eventKey = `${url}|${record.startDate}|${record.name.toLowerCase()}|${eventSchedule(record).startMinutes ?? "all-day"}`;
      if (seenEvents.has(eventKey)) {
        continue;
      }
      seenEvents.add(eventKey);
      const curated = [
        curatedByKey.get(`${url}|${record.startDate}`),
        curatedByKey.get(url),
      ].find(
        (candidate): candidate is EventSourceRecord =>
          candidate !== undefined && !claimedCurated.has(candidate.id),
      );
      let merged: EventSourceRecord;
      if (curated) {
        claimedCurated.add(curated.id);
        merged = overlay(record, curated);
      } else {
        merged = record;
        for (let suffix = 2; ids.has(merged.id); suffix += 1) {
          merged = { ...record, id: `${record.id}-${suffix}` };
        }
      }
      ids.add(merged.id);
      feedRecords.push(merged);
      run.published += 1;
    }
  }

  return {
    records: [
      ...input.curated.filter((record) => !claimedCurated.has(record.id)),
      ...feedRecords,
    ],
    runs,
  };
}

/**
 * A suspicious drop keeps the previous records the read no longer lists, but
 * every event the read still lists comes from the read: a retained copy must
 * not freeze a venue or time the source has since stated or corrected.
 */
function retainMissing(
  previous: readonly EventSourceRecord[],
  fresh: readonly EventSourceRecord[],
): EventSourceRecord[] {
  const key = (record: EventSourceRecord) =>
    `${eventUrlKey(record.sourceUrl)}|${record.startDate}|${record.name.toLowerCase()}`;
  const freshKeys = new Set(fresh.map(key));
  return [
    ...previous.filter((record) => !freshKeys.has(key(record))),
    ...fresh,
  ];
}

function isUpcoming(record: EventSourceRecord, today: string): boolean {
  return occurrenceIsUpcoming(eventOccurrence(record), today);
}

/**
 * When the Firestore registry cannot be read, nothing it produced last run
 * should be unpublished: keep previous records that came from neither the
 * CSV nor a code feed and were not published again this run.
 */
export function retainedRegistryRecords(input: {
  previous: readonly EventSourceRecord[];
  published: readonly EventSourceRecord[];
  csvIds: ReadonlySet<string>;
  codeFeedIds: ReadonlySet<string>;
}): EventSourceRecord[] {
  const publishedIds = new Set(input.published.map((record) => record.id));
  return input.previous.filter(
    (record) =>
      isUpcoming(record, todayIso()) &&
      !publishedIds.has(record.id) &&
      (record.feedId === null
        ? !input.csvIds.has(record.id)
        : !input.codeFeedIds.has(record.feedId)),
  );
}
