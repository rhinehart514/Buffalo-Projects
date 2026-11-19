import { recordLastDate } from "./history";
import { eventIdDate, seriesSlug, sourceKey } from "./identity";
import type { EventSourceRecord, PublishedEvent } from "./schema";
import {
  listEventSeries,
  listSeriesSummaries,
  type PastEventEntry,
} from "./series";
import { eventTopicPath, eventTopicsFor } from "./topics";

import type { FirstSeenEntries } from "@/changes/firstSeen";

export interface PastEventContext {
  readonly today: string;
  /** Published (upcoming) events. */
  readonly events: readonly PublishedEvent[];
  /** Every kept source record, past ones included. */
  readonly records: readonly EventSourceRecord[];
  readonly ledger: FirstSeenEntries;
  readonly past: readonly PastEventEntry[];
}

/**
 * Where an event page that is no longer published should send people, or
 * null for a 404.
 *
 * An event that happened moves permanently to the page that outlives it: its
 * series page when the program has upcoming dates, else its topic page when
 * the record is still kept, else /events. Its ranking and the searches still
 * arriving after the date then land somewhere useful.
 *
 * An event that disappeared before its date was withdrawn by its source
 * (cancelled, moved, or pulled). It stays a 404: a redirect would tell
 * Google and the searcher the event still exists elsewhere. An id Buffalo
 * Projects never published is also a 404.
 */
export function resolvePastEventRedirect(
  id: string,
  context: PastEventContext,
): string | null {
  const { today, records, ledger } = context;
  const record = records.find((candidate) => candidate.id === id) ?? null;
  const parsed = eventIdDate(id);
  const lastDate = record ? recordLastDate(record) : parsed.date;
  const kept = record !== null;
  const published = kept || id in ledger;
  if (lastDate && lastDate >= today) {
    // Still ahead and not published: the source withdrew it.
    return null;
  }
  const ended = lastDate !== null || (published && parsed.date === null);
  if (!ended) {
    return null;
  }
  const summaries = listSeriesSummaries(
    context.events,
    today,
    context.past,
  ).filter((summary) => summary.listed);
  const key = record ? sourceKey(record) : null;
  const byKey = key
    ? summaries.find((summary) => summary.series.sourceKeys.has(key))
    : undefined;
  if (byKey) {
    return byKey.path;
  }
  // Without a record, the id's readable base must name one series alone.
  const all = listEventSeries(context.events, today);
  const owners = all.filter((series) => series.idBases.has(parsed.base));
  const byBase =
    owners.length === 1
      ? summaries.find((summary) => summary.series.key === owners[0]!.key)
      : undefined;
  if (byBase) {
    return byBase.path;
  }
  if (!published) {
    return null;
  }
  // Several hosts run a program by that name ("lego-club"): their shared
  // topic still fits whichever one this was.
  const topic = record
    ? eventTopicsFor(record)[0]
    : owners.length > 1
      ? eventTopicsFor(owners[0]!.members[0]!).find((candidate) =>
          owners.every((series) => candidate.matches(series.members[0]!)),
        )
      : undefined;
  return topic ? eventTopicPath(topic.slug) : "/events";
}

/**
 * Where a series page goes once its program has no dates left, or null for a
 * 404. A series Buffalo Projects listed has past dates on record under the
 * name its slug came from (alone, or with its host when two hosts shared the
 * name). That page earned searches; like a past event it moves for good to
 * the topic its listings fit, else /events. A slug no past listing explains
 * was never a series here and stays a 404.
 */
export function resolveEndedSeriesRedirect(
  slug: string,
  past: readonly PastEventEntry[],
): string | null {
  const ran = past.filter(
    (entry) =>
      entry.name !== undefined &&
      (seriesSlug(entry.name) === slug ||
        (entry.host !== undefined &&
          seriesSlug(`${entry.name} ${entry.host}`) === slug)),
  );
  if (ran.length === 0) {
    return null;
  }
  const first = ran[0]!;
  const topic = eventTopicsFor({
    name: first.name ?? "",
    host: first.host ?? "",
    type: "",
    audience: "",
  })[0];
  return topic ? eventTopicPath(topic.slug) : "/events";
}
