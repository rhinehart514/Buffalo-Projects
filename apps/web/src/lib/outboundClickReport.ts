import { z } from "zod";

import { OutboundKindSchema } from "./outboundLinks";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OUTBOUND CLICK READ-BACK
// Folds the per-listing daily counters (`outboundClicks/{kind:id:day}`) into
// clicks per day by kind and link, and the most-clicked listings, for the
// admin Clicks tab.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const OUTBOUND_CLICK_WINDOW_DAYS = 30;
const TOP_LISTINGS = 25;
/** A day this many times the window's median is flagged for a look. */
const SPIKE_FACTOR = 5;

/** One stored counter document, as written by `writeOutboundClick`. */
export const OutboundClickDocSchema = z.object({
  kind: OutboundKindSchema,
  listingId: z.string(),
  organization: z.string().nullable().optional(),
  date: z.iso.date(),
  count: z.number().int().min(0),
  targets: z
    .object({
      apply: z.number().int().min(0).optional(),
      source: z.number().int().min(0).optional(),
    })
    .optional(),
});
export type OutboundClickDoc = z.infer<typeof OutboundClickDocSchema>;

const DaySchema = z.object({
  date: z.iso.date(),
  total: z.number().int(),
  job: z.number().int(),
  event: z.number().int(),
  apply: z.number().int(),
  source: z.number().int(),
  listings: z.number().int(),
  /** Far above the window's median: worth checking before reading it as demand. */
  spike: z.boolean(),
});

export const OutboundClickReportSchema = z.object({
  since: z.iso.date(),
  until: z.iso.date(),
  total: z.number().int(),
  medianDaily: z.number(),
  days: z.array(DaySchema),
  topListings: z.array(
    z.object({
      kind: OutboundKindSchema,
      listingId: z.string(),
      organization: z.string().nullable(),
      detailPath: z.string(),
      clicks: z.number().int(),
      apply: z.number().int(),
      source: z.number().int(),
      days: z.number().int(),
    }),
  ),
  unreadable: z.number().int(),
});
export type OutboundClickReport = z.infer<typeof OutboundClickReportSchema>;

function median(values: readonly number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  if (!sorted.length) {
    return 0;
  }
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

/** Each calendar day from `since` to `until`, inclusive. */
function eachDay(since: string, until: string): string[] {
  const days: string[] = [];
  for (
    let day = new Date(`${since}T00:00:00Z`);
    day.toISOString().slice(0, 10) <= until;
    day = new Date(day.getTime() + 86_400_000)
  ) {
    days.push(day.toISOString().slice(0, 10));
  }
  return days;
}

export function summarizeOutboundClicks(input: {
  docs: readonly unknown[];
  since: string;
  until: string;
}): OutboundClickReport {
  const days = new Map(
    eachDay(input.since, input.until).map((date) => [
      date,
      { date, total: 0, job: 0, event: 0, apply: 0, source: 0, listings: 0 },
    ]),
  );
  const listings = new Map<
    string,
    OutboundClickReport["topListings"][number]
  >();
  let unreadable = 0;

  for (const raw of input.docs) {
    const parsed = OutboundClickDocSchema.safeParse(raw);
    if (!parsed.success) {
      unreadable += 1;
      continue;
    }
    const doc = parsed.data;
    const day = days.get(doc.date);
    if (!day) {
      continue;
    }
    const apply = doc.targets?.apply ?? 0;
    const source = doc.targets?.source ?? 0;
    day.total += doc.count;
    day[doc.kind] += doc.count;
    day.apply += apply;
    day.source += source;
    day.listings += 1;

    const key = `${doc.kind}:${doc.listingId}`;
    const listing = listings.get(key) ?? {
      kind: doc.kind,
      listingId: doc.listingId,
      organization: doc.organization ?? null,
      detailPath: `/${doc.kind === "job" ? "jobs" : "events"}/${encodeURIComponent(doc.listingId)}`,
      clicks: 0,
      apply: 0,
      source: 0,
      days: 0,
    };
    listing.clicks += doc.count;
    listing.apply += apply;
    listing.source += source;
    listing.days += 1;
    listings.set(key, listing);
  }

  const rows = [...days.values()];
  // Days before the first recorded click predate the counter, not demand.
  const firstCounted = rows.findIndex((row) => row.total > 0);
  const medianDaily = median(
    rows.slice(Math.max(0, firstCounted)).map((row) => row.total),
  );
  // With a quiet baseline, a floor keeps an ordinary busy day from flagging.
  const spikeAt = Math.max(medianDaily * SPIKE_FACTOR, 50);
  return {
    since: input.since,
    until: input.until,
    total: rows.reduce((sum, row) => sum + row.total, 0),
    medianDaily,
    days: rows
      .map((row) => ({ ...row, spike: row.total >= spikeAt }))
      .reverse(),
    topListings: [...listings.values()]
      .sort(
        (left, right) =>
          right.clicks - left.clicks ||
          left.listingId.localeCompare(right.listingId),
      )
      .slice(0, TOP_LISTINGS),
    unreadable,
  };
}
