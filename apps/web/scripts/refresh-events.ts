#!/usr/bin/env tsx
import { type FeedParseResult } from "../src/events/feedResult";
import { todayIso as localDate } from "../src/time/buffaloDate";
/**
 * Rebuilds src/data/buffalo-events.json from the curated directory CSV, the
 * reviewed feeds in src/events/feeds.ts, and the Firestore registry: sources
 * organizers submitted and an admin approved, plus admin-form events.
 *
 * Jev (TYPESAFE_API_KEY) decides: which parts of a plain page are events and
 * which quoted spans are their details, which broad-calendar events are
 * relevant (and which listing sentence says why), which cross-source pairs
 * are one event, and how useful each event is to builders. Decisions are
 * cached by content; without the key only cached decisions apply, and a page
 * or broad feed with undecided items keeps its previous records. The
 * registry needs FIREBASE_SERVICE_ACCOUNT_BASE64; without it (or if the read
 * fails) the run keeps every previously published registry record.
 *
 * Past the calendar exports, the run reads each Meetup event page for its
 * venue, each Luma calendar's item list for location type and address, and
 * every upcoming or recurring hand-curated row's cited page (see
 * src/events/curatedCheck.ts). Page reads go one at a time per host, 1.5s
 * apart, and are cached in .cache/event-source-pages.json for 20 hours.
 * EVENTS_SOURCE_PAGES=off skips all three.
 *
 *   pnpm events:refresh            write the artifact and report
 *   pnpm events:refresh --dry-run  write only the report
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { scoreBuilderFit } from "../src/events/builderFit";
import { parseCuratedEvents } from "../src/events/curated";
import {
  applyCuratedChecks,
  checkCuratedRecord,
  curatedRowsToCheck,
  decideCuratedActions,
  groupListings,
  type CuratedCheck,
} from "../src/events/curatedCheck";
import { dedupeEvents } from "../src/events/dedupe";
import {
  EVENT_FEEDS,
  eventFeedRegistry,
  type EventFeed,
} from "../src/events/feeds";

import {
  mergeEventRecords,
  retainedRegistryRecords,
  type FeedAttempt,
} from "../src/events/merge";
import {
  EventsArtifactSchema,
  type EventSourceRecord,
} from "../src/events/schema";
import {
  classifiedFeedOutcome,
  classifyFeedRelevance,
  type AwaitingReview,
} from "../src/events/relevance";
import {
  emptyMeetupVenueStats,
  type MeetupVenueStats,
} from "../src/events/meetupVenues";
import { sourcePageReader } from "../src/events/sourcePage";
import { fileSourcePageCache } from "../src/events/sourcePageFileCache";
import { readEventFeed } from "../src/events/sourceReader";
import { createEventSourceStore } from "../src/events/sourceStore";
import {
  adminDb,
  isFirebaseAdminConfigured,
} from "../src/services/firebaseAdmin";
import { fileExtractionCache } from "../src/services/groundedExtraction";
import {
  addJevStats,
  emptyJevStats,
  jevRunner,
  mapLimited,
  type JevRunner,
  type JevStats,
} from "../src/services/jev";

import { atomicJsonWrite } from "./atomic-write";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const csvPath = join(appRoot, "..", "..", "gtm", "local-events-directory.csv");
const artifactPath = join(appRoot, "src", "data", "buffalo-events.json");
const reportPath = join(appRoot, "artifacts", "events-refresh-report.json");
const extractionCache = fileExtractionCache(
  join(appRoot, ".cache", "extractions"),
);
const sourcePagesEnabled = process.env["EVENTS_SOURCE_PAGES"] !== "off";
const sourcePageCache = fileSourcePageCache(
  join(appRoot, ".cache", "event-source-pages.json"),
);
/** Network page reads per run; the rest wait for the next run's cache misses. */
const MAX_SOURCE_PAGE_READS = 250;
const sourcePages = sourcePageReader({
  userAgent:
    "BuffaloProjectsEventsCollector/1.0 (+https://buffaloprojects.com/methodology/jobs-and-events)",
  cache: sourcePageCache,
  maxReads: MAX_SOURCE_PAGE_READS,
});

/** TypeSafe's list price for Jev, input and output alike. */
const JEV_USD_PER_MILLION_TOKENS = 0.04;

/** Live Jev call durations, for the report. */
const jevLatenciesMs: number[] = [];
const liveJev = jevRunner();
/** null without TYPESAFE_API_KEY: decisions then come from the cache only. */
const jev: JevRunner | null = liveJev
  ? async (request) => {
      const started = performance.now();
      try {
        return await liveJev(request);
      } finally {
        jevLatenciesMs.push(performance.now() - started);
      }
    }
  : null;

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

interface RegistryRead {
  status: "read" | "skipped" | "failed";
  reason: string | null;
  approvedFeeds: EventFeed[];
  eventRecords: EventSourceRecord[];
}

async function readRegistry(): Promise<RegistryRead> {
  const empty = { approvedFeeds: [], eventRecords: [] };
  if (!isFirebaseAdminConfigured()) {
    return {
      status: "skipped",
      reason: "FIREBASE_SERVICE_ACCOUNT_BASE64 is not set",
      ...empty,
    };
  }
  try {
    const store = createEventSourceStore(adminDb);
    const [approvedFeeds, eventRecords] = await Promise.all([
      store.listApprovedFeeds(),
      store.listEventRecords(),
    ]);
    return { status: "read", reason: null, approvedFeeds, eventRecords };
  } catch (error) {
    return {
      status: "failed",
      reason: error instanceof Error ? error.message : String(error),
      ...empty,
    };
  }
}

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
    } = await readEventFeed(feed, {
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
  const reads = await mapLimited(rows, 6, (row) => sourcePages(row.sourceUrl));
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

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const now = new Date();
  const csvRecords = parseCuratedEvents(readFileSync(csvPath, "utf8"), (path) =>
    existsSync(join(appRoot, "public", path.slice(1))),
  );
  const csvIds = new Set(csvRecords.map((record) => record.id));
  const registry = await readRegistry();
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
  const previous = EventsArtifactSchema.parse(
    JSON.parse(readFileSync(artifactPath, "utf8")),
  ).records;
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

  atomicJsonWrite(reportPath, {
    generatedAt: artifact.generatedAt,
    mode: dryRun ? "dry-run" : "refresh",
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
      configured: liveJev !== null,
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
  });
  if (sourcePagesEnabled) {
    sourcePageCache.save(now);
  }
  if (!dryRun) {
    atomicJsonWrite(artifactPath, artifact);
  }

  for (const run of runs) {
    const relevance =
      run.notRelevant + run.awaitingReview + run.awaitingClassification > 0
        ? `, ${run.observed} seen, ${run.awaitingReview} awaiting review, ${run.notRelevant} rejected${run.awaitingClassification ? `, ${run.awaitingClassification} undecided` : ""}`
        : "";
    const detail = `${run.reason ?? `${run.rejected.length} rejected`}${relevance}`;
    console.log(
      `${run.status.padEnd(8)} ${String(run.published).padStart(3)} ${run.feedId} (${detail})`,
    );
  }
  console.log(
    `dedupe: ${dedupe.merges.filter((merge) => merge.basis === "same-time-and-place").length} merged by same time and place; ${dedupe.candidatePairs} candidate pairs, ${dedupe.merges.filter((merge) => merge.basis === "jev").length} merged by Jev, ${dedupe.unsure.length} unsure, ${dedupe.judgedDifferent} different, ${dedupe.pending} undecided`,
  );
  const venues = stats.meetupVenues;
  console.log(
    `source pages: ${sourcePages.reads()} fetched; Meetup venues ${venues.filled} filled, ${venues.unavailable} "Venue on Meetup", ${venues.cancelled} cancelled; Luma item lists ${stats.lumaFailures.length ? `failed for ${stats.lumaFailures.join("; ")}` : "read"}`,
  );
  console.log(
    `curated re-check ${curatedChecks.status}: ${curatedChecks.checked} rows, ${curatedChecks.read} read, ${curatedChecks.gone} gone, ${curatedChecks.failed} unreadable, ${curatedChecks.hidden} hidden, ${curatedChecks.flagged.length} flagged`,
  );
  console.log(
    `jev: ${jevTotal.calls} calls, ${jevTotal.cacheHits} cache hits, ${jevTotal.inputTokens + jevTotal.outputTokens} tokens, p50 ${percentile(jevLatenciesMs, 0.5) ?? "-"}ms p95 ${percentile(jevLatenciesMs, 0.95) ?? "-"}ms, ~$${jevCost(jevTotal).toFixed(4)}; ${unscored} records without a builder-fit score`,
  );
  console.log(
    `registry ${registry.status}: ${registry.approvedFeeds.length} approved sources, ${adminRecords.length} admin events${registry.reason ? ` (${registry.reason}; kept ${retained.length} previous records)` : ""}`,
  );
  console.log(
    `${records.length} records (${csvRecords.length} curated) ${dryRun ? "[dry run]" : `-> ${artifactPath}`}`,
  );
  if (
    runs.every((run) => run.status === "failed" || run.status === "skipped")
  ) {
    process.exitCode = 1;
  }
}

await main();
