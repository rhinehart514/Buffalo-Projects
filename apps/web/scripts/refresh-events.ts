#!/usr/bin/env tsx
/**
 * Rebuilds src/data/buffalo-events.json from the curated directory CSV, the
 * reviewed feeds in src/events/feeds.ts, and the Firestore registry: sources
 * organizers submitted and an admin approved, plus admin-form events.
 *
 * Jev (TYPESAFE_API_KEY) decides: which broad-calendar events are relevant,
 * which cross-source pairs are one event, and how useful each event is to
 * builders. Decisions are cached by content; without the key only cached
 * decisions apply and a broad feed with undecided events keeps its previous
 * records. OPENAI_API_KEY adds quote-checked page reading and relevance
 * quotes. The registry needs FIREBASE_SERVICE_ACCOUNT_BASE64; without it (or
 * if the read fails) the run keeps every previously published registry record.
 *
 *   pnpm events:refresh            write the artifact and report
 *   pnpm events:refresh --dry-run  write only the report
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { scoreBuilderFit } from "../src/events/builderFit";
import { parseCuratedEvents } from "../src/events/curated";
import { dedupeEvents } from "../src/events/dedupe";
import {
  EVENT_FEEDS,
  eventFeedRegistry,
  type EventFeed,
} from "../src/events/feeds";
import { localDate, type FeedParseResult } from "../src/events/ics";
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
import { readEventFeed } from "../src/events/sourceReader";
import { createEventSourceStore } from "../src/events/sourceStore";
import {
  adminDb,
  isFirebaseAdminConfigured,
} from "../src/services/firebaseAdmin";
import {
  fileExtractionCache,
  type BatchStats,
} from "../src/services/groundedExtraction";
import {
  addJevStats,
  emptyJevStats,
  jevRunner,
  type JevRunner,
  type JevStats,
} from "../src/services/jev";
import {
  createStructuredResponse,
  isOpenAiConfigured,
} from "../src/services/openaiClient";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const csvPath = join(appRoot, "..", "..", "gtm", "local-events-directory.csv");
const artifactPath = join(appRoot, "src", "data", "buffalo-events.json");
const reportPath = join(appRoot, "artifacts", "events-refresh-report.json");
const extractionCache = fileExtractionCache(
  join(appRoot, ".cache", "extractions"),
);

function atomicJsonWrite(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  const temporaryPath = `${path}.tmp`;
  writeFileSync(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  renameSync(temporaryPath, path);
}

/** null without a key: page reading is skipped and quotes stay null. */
const model = isOpenAiConfigured() ? createStructuredResponse : null;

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

async function readFeedCounted(
  feed: EventFeed,
  now: Date,
  stats: BatchStats,
): Promise<FeedParseResult> {
  const { result, extraction } = await readEventFeed(feed, {
    now,
    cache: extractionCache,
    create: model ?? undefined,
  });
  if (extraction) {
    stats.calls += 1;
    stats.cacheHits += extraction.cached ? 1 : 0;
    stats.inputTokens += extraction.usage?.inputTokens ?? 0;
    stats.outputTokens += extraction.usage?.outputTokens ?? 0;
  }
  return result;
}

interface Stats {
  extraction: BatchStats;
  quotes: BatchStats;
  relevance: JevStats;
}

async function attemptFeed(
  feed: EventFeed,
  now: Date,
  stats: Stats,
  review: Map<string, AwaitingReview[]>,
): Promise<FeedAttempt> {
  const attemptedAt = now.toISOString();
  if (feed.format === "page" && !model) {
    return {
      feed,
      attemptedAt,
      outcome: { ok: false, skipped: true, error: "OPENAI_API_KEY is not set" },
    };
  }
  try {
    const read = await readFeedCounted(feed, now, stats.extraction);
    if (feed.relevance === "all") {
      return { feed, attemptedAt, outcome: { ok: true, result: read } };
    }
    const classified = await classifyFeedRelevance({
      result: read,
      feed,
      run: jev,
      cache: extractionCache,
      stats: stats.relevance,
      create: model,
    });
    addJevStats(stats.quotes, classified.quoteStats);
    if (classified.pending === 0) {
      review.set(feed.id, classified.awaitingReview);
    }
    return {
      feed,
      attemptedAt,
      outcome: classifiedFeedOutcome(read.records.length, classified),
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
    extraction: emptyJevStats(),
    quotes: emptyJevStats(),
    relevance: emptyJevStats(),
  };
  const dedupeStats = emptyJevStats();
  const builderFitStats = emptyJevStats();
  const awaitingReview = new Map<string, AwaitingReview[]>();
  const attempts = await Promise.all(
    feeds.map((feed) => attemptFeed(feed, now, stats, awaitingReview)),
  );
  const merged = mergeEventRecords({ curated, attempts, previous });
  const { runs } = merged;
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
  for (const part of [stats.relevance, dedupeStats, builderFitStats]) {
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
    extraction: stats.extraction,
    relevanceQuotes: stats.quotes,
    jev: {
      configured: liveJev !== null,
      relevance: stats.relevance,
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
    feedRuns: runs,
  });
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
    `dedupe: ${dedupe.candidatePairs} candidate pairs, ${dedupe.merges.length} merged, ${dedupe.unsure.length} unsure, ${dedupe.judgedDifferent} different, ${dedupe.pending} undecided`,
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
