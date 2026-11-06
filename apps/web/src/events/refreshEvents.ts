import { scoreBuilderFit } from "./builderFit";
import {
  applyCuratedChecks,
  checkCuratedRecord,
  curatedRowsToCheck,
  decideCuratedActions,
  groupListings,
  type CuratedCheck,
} from "./curatedCheck";
import { dedupeEvents } from "./dedupe";
import { EVENT_FEEDS, eventFeedRegistry, type EventFeed } from "./feeds";
import { emptyMeetupVenueStats, type MeetupVenueStats } from "./meetupVenues";
import {
  mergeEventRecords,
  retainedRegistryRecords,
  type FeedAttempt,
} from "./merge";
import {
  classifiedFeedOutcome,
  classifyFeedRelevance,
  type AwaitingReview,
} from "./relevance";
import { EventsArtifactSchema, type EventSourceRecord } from "./schema";
import type { SourcePageReader } from "./sourcePage";
import { readEventFeed } from "./sourceReader";

import type { ExtractionCache } from "@/services/groundedExtraction";
import {
  addJevStats,
  emptyJevStats,
  mapLimited,
  type JevRunner,
  type JevStats,
} from "@/services/jev";
import { todayIso as localDate } from "@/time/buffaloDate";

const JEV_USD_PER_MILLION_TOKENS = 0.04;

function percentile(values: readonly number[], share: number): number | null {
  const sorted = [...values].sort((left, right) => left - right);
  const value =
    sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
  return value === undefined ? null : Math.round(value);
}

function jevCost(stats: JevStats): number {
  return (
    ((stats.inputTokens + stats.outputTokens) * JEV_USD_PER_MILLION_TOKENS) /
    1_000_000
  );
}

export interface RegistryRead {
  status: "read" | "skipped" | "failed";
  reason: string | null;
  approvedFeeds: EventFeed[];
  eventRecords: EventSourceRecord[];
}

export interface RefreshEventsInput {
  csvRecords: EventSourceRecord[];
  previous: readonly EventSourceRecord[];
  registry: RegistryRead;
  now: Date;
  mode: "dry-run" | "refresh";
  run: JevRunner | null;
  cache: ExtractionCache;
  sourcePagesEnabled: boolean;
  sourcePages: SourcePageReader & { reads(): number };
  jevLatenciesMs: readonly number[];
  readFeed?: typeof readEventFeed;
}

export async function refreshEvents({
  csvRecords,
  previous,
  registry,
  now,
  mode,
  run: jev,
  cache: extractionCache,
  sourcePagesEnabled,
  sourcePages,
  jevLatenciesMs,
  readFeed = readEventFeed,
}: RefreshEventsInput) {
  interface Stats {
    pageEvents: JevStats;
    relevance: JevStats;
    quotes: JevStats;
    meetupVenues: MeetupVenueStats;
    lumaFailures: string[];
  }

  async function attemptFeed(
    feed: EventFeed,
    now: Date,
    stats: Stats,
    review: Map<string, AwaitingReview[]>,
  ): Promise<FeedAttempt> {
    const attemptedAt = now.toISOString();
    try {
      const {
        result: read,
        page,
        completeness,
      } = await readFeed(feed, {
        now,
        run: jev,
        cache: extractionCache,
        stats: stats.pageEvents,
        enrich: sourcePagesEnabled
          ? {
              pages: sourcePages,
              meetup: stats.meetupVenues,
              lumaFailures: stats.lumaFailures,
            }
          : undefined,
      });
      // Publishing the decided blocks alone would silently drop the rest.
      if (page && page.pending > 0) {
        return {
          feed,
          attemptedAt,
          outcome: {
            ok: false,
            skipped: true,
            error: `TYPESAFE_API_KEY is not set; ${page.pending} of ${page.blocks} page blocks await a decision`,
          },
        };
      }
      if (feed.relevance === "all") {
        return {
          feed,
          attemptedAt,
          outcome: { ok: true, result: read, completeness },
        };
      }
      const classified = await classifyFeedRelevance({
        result: read,
        feed,
        run: jev,
        cache: extractionCache,
        stats: stats.relevance,
        quoteStats: stats.quotes,
      });
      if (classified.pending === 0) {
        review.set(feed.id, classified.awaitingReview);
      }
      const outcome = classifiedFeedOutcome(read.records.length, classified);
      return {
        feed,
        attemptedAt,
        outcome: outcome.ok ? { ...outcome, completeness } : outcome,
      };
    } catch (error) {
      return {
        feed,
        attemptedAt,
        outcome: {
          ok: false,
          error: error instanceof Error ? error.message : String(error),
        },
      };
    }
  }

  interface CuratedRecheck {
    records: EventSourceRecord[];
    status: "read" | "skipped";
    checked: number;
    read: number;
    gone: number;
    failed: number;
    hidden: number;
    /** Every row with a flag, for the triage output. */
    flagged: CuratedCheck[];
  }

  /**
   * Re-reads the cited page of every upcoming or recurring curated row still
   * unclaimed by a feed, hides confirmed removals, and returns the flags.
   */
  async function recheckCurated(input: {
    records: EventSourceRecord[];
    previous: readonly EventSourceRecord[];
    feeds: readonly EventFeed[];
    runs: Parameters<typeof groupListings>[1];
    attempts: readonly FeedAttempt[];
    today: string;
  }): Promise<CuratedRecheck> {
    const empty = {
      checked: 0,
      read: 0,
      gone: 0,
      failed: 0,
      hidden: 0,
      flagged: [],
    };
    if (!sourcePagesEnabled) {
      return { records: input.records, status: "skipped", ...empty };
    }
    const recordsByFeed = new Map(
      input.attempts.flatMap((attempt) =>
        attempt.outcome.ok
          ? [[attempt.feed.id, attempt.outcome.result.records] as const]
          : [],
      ),
    );
    const groups = groupListings(input.feeds, input.runs, recordsByFeed);
    const rows = curatedRowsToCheck(input.records, input.today);
    const reads = await mapLimited(rows, 6, (row) =>
      sourcePages(row.sourceUrl),
    );
    const checks = decideCuratedActions(
      rows.map((row, index) =>
        checkCuratedRecord(row, reads[index]!, { today: input.today, groups }),
      ),
    );
    return {
      records: applyCuratedChecks(input.records, checks, input.previous),
      status: "read",
      checked: checks.length,
      read: checks.filter((check) => check.outcome === "read").length,
      gone: checks.filter((check) => check.outcome === "gone").length,
      failed: checks.filter((check) => check.outcome === "failed").length,
      hidden: checks.filter((check) => check.action === "hidden").length,
      flagged: checks.filter((check) => check.flags.length > 0),
    };
  }

  const csvIds = new Set(csvRecords.map((record) => record.id));
  const registryRejected: string[] = [];
  // Admin-form events are curated rows that live in Firestore instead of git.
  const adminRecords = registry.eventRecords.filter((record) => {
    if (csvIds.has(record.id)) {
      registryRejected.push(`${record.id}: id is already a curated CSV row`);
      return false;
    }
    return true;
  });
  const curated = [...csvRecords, ...adminRecords];
  const { feeds, rejected } = eventFeedRegistry(registry.approvedFeeds);
  registryRejected.push(...rejected);
  const stats: Stats = {
    pageEvents: emptyJevStats(),
    relevance: emptyJevStats(),
    quotes: emptyJevStats(),
    meetupVenues: emptyMeetupVenueStats(),
    lumaFailures: [],
  };
  const dedupeStats = emptyJevStats();
  const builderFitStats = emptyJevStats();
  const awaitingReview = new Map<string, AwaitingReview[]>();
  const attempts = await Promise.all(
    feeds.map((feed) => attemptFeed(feed, now, stats, awaitingReview)),
  );
  const merged = mergeEventRecords({ curated, attempts, previous });
  const { runs } = merged;
  const curatedChecks = await recheckCurated({
    records: merged.records,
    previous,
    feeds,
    runs,
    attempts,
    today: localDate(now),
  });
  merged.records = curatedChecks.records;
  const retained =
    registry.status === "read"
      ? []
      : retainedRegistryRecords({
          previous,
          published: merged.records,
          csvIds,
          codeFeedIds: new Set(EVENT_FEEDS.map((feed) => feed.id)),
        });
  const { records: deduped, report: dedupe } = await dedupeEvents({
    records: [...merged.records, ...retained],
    feeds,
    curatedIds: new Set(curated.map((record) => record.id)),
    today: localDate(now),
    run: jev,
    cache: extractionCache,
    stats: dedupeStats,
  });
  const { records, unscored } = await scoreBuilderFit({
    records: deduped,
    previous,
    run: jev,
    cache: extractionCache,
    stats: builderFitStats,
  });
  const jevTotal = emptyJevStats();
  for (const part of [
    stats.pageEvents,
    stats.relevance,
    stats.quotes,
    dedupeStats,
    builderFitStats,
  ]) {
    addJevStats(jevTotal, part);
  }
  for (const merge of dedupe.merges) {
    const run = runs.find(
      (candidate) => candidate.feedId === merge.loser.feedId,
    );
    if (run) {
      run.published -= 1;
    }
  }
  const artifact = EventsArtifactSchema.parse({
    generatedAt: now.toISOString(),
    records,
  });

  const report = {
    generatedAt: artifact.generatedAt,
    mode,
    curatedRecordCount: csvRecords.length,
    registry: {
      status: registry.status,
      reason: registry.reason,
      approvedSourceCount: registry.approvedFeeds.length,
      adminEventCount: adminRecords.length,
      retainedRecordCount: retained.length,
      rejected: registryRejected,
    },
    feedRecordCount: records.filter((record) => record.feedId !== null).length,
    publishedRecordCount: records.length,
    jev: {
      configured: jev !== null,
      pageEvents: stats.pageEvents,
      relevance: stats.relevance,
      relevanceQuotes: stats.quotes,
      dedupe: dedupeStats,
      builderFit: builderFitStats,
      total: jevTotal,
      latencyMs: {
        p50: percentile(jevLatenciesMs, 0.5),
        p95: percentile(jevLatenciesMs, 0.95),
      },
      estimatedCostUsd: Number(jevCost(jevTotal).toFixed(4)),
    },
    awaitingReview: Object.fromEntries(awaitingReview),
    builderFitUnscored: unscored,
    dedupe,
    sourcePages: {
      enabled: sourcePagesEnabled,
      networkReads: sourcePages.reads(),
      meetupVenues: stats.meetupVenues,
      lumaFailures: stats.lumaFailures,
    },
    curatedChecks: {
      status: curatedChecks.status,
      checked: curatedChecks.checked,
      read: curatedChecks.read,
      gone: curatedChecks.gone,
      failed: curatedChecks.failed,
      hidden: curatedChecks.hidden,
      flagged: curatedChecks.flagged,
    },
    feedRuns: runs,
  };
  return {
    artifact,
    report,
    failed: runs.every(
      (run) => run.status === "failed" || run.status === "skipped",
    ),
  };
}
