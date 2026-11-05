// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PAGE EVENTS
// Reads events from a page with no calendar feed or event markup. Code splits
// the page into blocks and proposes candidate spans; Jev decides which blocks
// are events and picks among the spans; code parses every value it publishes
// from the picked span and computes monthly dates itself.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import {
  emptyFeedResult,
  type EventEvidence,
  type FeedParseResult,
} from "./feedResult";
import type { EventFeed } from "./feeds";
import { occurrenceId } from "./identity";
import { rememberEventOccurrence, occurrenceFromWallTimes } from "./occurrence";
import { pageBlocks } from "./pageBlocks";
import {
  blockCandidates,
  WEEKDAYS,
  type BlockCandidates,
  type MonthlyRule,
} from "./pageCandidates";
import type { PageBlock } from "./pageEventContracts";
import { blockPicks, blockRequest, type BlockPicks } from "./pagePick";
import { EventSourceRecordSchema } from "./schema";

import type { ExtractionCache } from "@/services/groundedExtraction";
import {
  decide,
  mapLimited,
  type JevRunner,
  type JevStats,
} from "@/services/jev";
import { clockLabel, todayIso } from "@/time/buffaloDate";

/** How far ahead a monthly rule is expanded into dated records. */
const HORIZON_DAYS = 90;

/** Dates in the next `days` days that match "the Nth weekday of the month". */
export function monthlyOccurrences(
  rule: MonthlyRule,
  from: string,
  days: number,
): string[] {
  const weekday = WEEKDAYS.indexOf(rule.weekday);
  const start = new Date(`${from}T12:00:00Z`);
  const end = new Date(start.getTime() + days * 86_400_000);
  const results: string[] = [];
  for (
    let month = new Date(
      Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1, 12),
    );
    month <= end;
    month = new Date(
      Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1, 12),
    )
  ) {
    const matches: Date[] = [];
    for (
      let day = new Date(month);
      day.getUTCMonth() === month.getUTCMonth();
      day = new Date(day.getTime() + 86_400_000)
    ) {
      if (day.getUTCDay() === weekday) {
        matches.push(day);
      }
    }
    const pick =
      rule.ordinal === -1 ? matches.at(-1) : matches[rule.ordinal - 1];
    if (pick && pick >= start && pick <= end) {
      results.push(pick.toISOString().slice(0, 10));
    }
  }
  return results;
}

function blockLabel(block: PageBlock, candidates: BlockCandidates): string {
  return (
    candidates.titles[0]?.value ??
    block.heading ??
    block.text.slice(0, 60).replace(/\s+/g, " ")
  );
}

/** Records for one block Jev read as an event, from the picked spans only. */
function blockRecords(
  picks: BlockPicks,
  label: string,
  feed: EventFeed,
  today: string,
  result: FeedParseResult,
  evidence: Record<string, EventEvidence>,
): void {
  if (!picks.title) {
    result.rejected.push(`${label}: no clear event name on the page`);
    return;
  }
  const dates = new Map<string, string>();
  for (const date of picks.dates) {
    dates.set(date.value, date.span);
  }
  if (picks.rule) {
    for (const date of monthlyOccurrences(
      picks.rule.value,
      today,
      HORIZON_DAYS,
    )) {
      if (!dates.has(date)) {
        dates.set(date, picks.rule.span);
      }
    }
  }
  if (dates.size === 0) {
    result.rejected.push(`${label}: no clear date or monthly schedule`);
    return;
  }
  const time = picks.time?.value ?? null;
  const times = time
    ? ` ${clockLabel(time.start)}${time.end ? ` to ${clockLabel(time.end)}` : ""}`
    : "";
  const fieldQuotes: EventEvidence = { name: picks.title.span };
  if (picks.time) {
    fieldQuotes.startTime = picks.time.span;
    if (picks.time.value.end) {
      fieldQuotes.endTime = picks.time.span;
    }
  }
  if (picks.venue) {
    fieldQuotes.venue = picks.venue.span;
  }
  if (picks.link) {
    fieldQuotes.url = picks.link.span;
  }
  for (const [date, dateQuote] of [...dates].sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    if (date < today) {
      result.pastCount += 1;
      continue;
    }
    const parsed = EventSourceRecordSchema.safeParse({
      id: occurrenceId({
        name: picks.title.value,
        feedId: feed.id,
        startDate: date,
        collision: "page",
      }),
      name: picks.title.value,
      eventFamily: feed.defaults.eventFamily,
      type: feed.defaults.type,
      status: "upcoming",
      dateOrCadence: `${date}${times}`,
      host: feed.organization,
      venue: picks.venue?.value ?? "",
      audience: feed.defaults.audience,
      sourceUrl: picks.link?.value ?? feed.url,
      imagePath: null,
      imageAlt: null,
      imageSourceUrl: null,
      startDate: date,
      isRecurring: picks.rule !== null,
      feedId: feed.id,
    });
    if (!parsed.success) {
      result.rejected.push(`${label}: ${parsed.error.issues[0]?.message}`);
    } else if (evidence[parsed.data.id]) {
      result.rejected.push(`${label}: listed twice on ${date}`);
    } else {
      rememberEventOccurrence(
        parsed.data,
        occurrenceFromWallTimes(
          { date, time: time?.start ?? null },
          time?.end ? { date, time: time.end } : null,
          {
            rangeEndDate: null,
            recurrence: picks.rule !== null,
            inferOvernight: true,
            recurrenceEvidence: picks.rule?.span,
          },
        ),
      );
      result.records.push(parsed.data);
      evidence[parsed.data.id] = { ...fieldQuotes, date: dateQuote };
    }
  }
}

export interface PageEventsRead {
  result: FeedParseResult;
  /** Blocks Jev was asked about (or answered from the cache). */
  blocks: number;
  /** Blocks with no decision: no runner and nothing cached. */
  pending: number;
}

/**
 * One cached Jev decision per block that has at least one date or monthly
 * rule; a block with neither cannot become an event, so it costs nothing.
 */
export async function readPageEvents(input: {
  markdown: string;
  feed: EventFeed;
  now: Date;
  run: JevRunner | null;
  cache?: ExtractionCache;
  stats?: JevStats;
  concurrency?: number;
}): Promise<PageEventsRead> {
  const { feed, now } = input;
  const today = todayIso(now);
  const asked = pageBlocks(input.markdown, now)
    .map((block) => ({
      block,
      candidates: blockCandidates(block, {
        reference: now,
        pageUrl: feed.url,
        allowedHosts: feed.allowedHosts,
      }),
    }))
    .filter(
      ({ candidates }) =>
        candidates.dates.length > 0 || candidates.rules.length > 0,
    );
  const answers = await mapLimited(
    asked,
    input.concurrency ?? 6,
    ({ block, candidates }) =>
      decide(blockRequest(block, candidates, feed.organization), {
        run: input.run,
        cache: input.cache,
        stats: input.stats,
      }),
  );

  const result = emptyFeedResult();
  const evidence: Record<string, EventEvidence> = {};
  let pending = 0;
  asked.forEach(({ block, candidates }, index) => {
    const answer = answers[index];
    const label = blockLabel(block, candidates);
    if (answer === null || answer === undefined) {
      pending += 1;
      return;
    }
    const picks = blockPicks(answer, candidates);
    if (!picks.isEvent) {
      result.rejected.push(
        `${label}: not a single event or monthly session (${picks.kind}, ${Math.round(picks.eventProbability * 100)}% event)`,
      );
      return;
    }
    blockRecords(picks, label, feed, today, result, evidence);
  });
  return {
    result: { ...result, evidence },
    blocks: asked.length,
    pending,
  };
}
