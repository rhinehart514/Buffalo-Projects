#!/usr/bin/env tsx
/**
 * Rebuilds src/data/buffalo-events.json from the curated directory CSV, the
 * reviewed feeds in src/events/feeds.ts, and the Firestore registry: sources
 * organizers submitted and an admin approved, plus admin-form events.
 *
 * Broad feeds are filtered for relevance, and cross-source duplicates are
 * merged, under quote-checked model verdicts. Without OPENAI_API_KEY only
 * cached verdicts are used and anything still undecided keeps its previous
 * state. The registry needs FIREBASE_SERVICE_ACCOUNT_BASE64; without it (or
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
import { classifyFeedRelevance } from "../src/events/relevance";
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

function emptyStats(): BatchStats {
  return { calls: 0, cacheHits: 0, inputTokens: 0, outputTokens: 0 };
}

function addStats(total: BatchStats, add: BatchStats): void {
  total.calls += add.calls;
  total.cacheHits += add.cacheHits;
  total.inputTokens += add.inputTokens;
  total.outputTokens += add.outputTokens;
}

/** null without a key: verdicts then come from the cache only. */
const model = isOpenAiConfigured() ? createStructuredResponse : null;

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

async function attemptFeed(
  feed: EventFeed,
  now: Date,
  stats: { extraction: BatchStats; classification: BatchStats },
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
      cache: extractionCache,
      create: model,
    });
    addStats(stats.classification, classified.stats);
    if (classified.pending > 0 && !model) {
      // Publishing only the cached verdicts would silently drop the rest, so
      // the feed keeps its previous records until a key is available.
      return {
        feed,
        attemptedAt,
        outcome: {
          ok: false,
          skipped: true,
          error: `OPENAI_API_KEY is not set; ${classified.pending} events await classification`,
          seen: {
            observed: read.records.length,
            prefiltered: classified.result.prefilteredCount,
            pending: classified.pending,
          },
        },
      };
    }
    return {
      feed,
      attemptedAt,
      outcome: { ok: true, result: classified.result },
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
  const stats = { extraction: emptyStats(), classification: emptyStats() };
  const attempts = await Promise.all(
    feeds.map((feed) => attemptFeed(feed, now, stats)),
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
  const { records, report: dedupe } = await dedupeEvents({
    records: [...merged.records, ...retained],
    feeds,
    curatedIds: new Set(curated.map((record) => record.id)),
    today: localDate(now),
    cache: extractionCache,
    create: model,
  });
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
    classification: stats.classification,
    dedupe,
    feedRuns: runs,
  });
  if (!dryRun) {
    atomicJsonWrite(artifactPath, artifact);
  }

  for (const run of runs) {
    const relevance =
      run.prefiltered + run.notRelevant + run.awaitingClassification > 0
        ? `, ${run.observed} seen, ${run.prefiltered} pre-filtered, ${run.notRelevant} not relevant, ${run.awaitingClassification} awaiting`
        : "";
    const detail = `${run.reason ?? `${run.rejected.length} rejected`}${relevance}`;
    console.log(
      `${run.status.padEnd(8)} ${String(run.published).padStart(3)} ${run.feedId} (${detail})`,
    );
  }
  console.log(
    `dedupe: ${dedupe.candidatePairs} candidate pairs, ${dedupe.merges.length} merged, ${dedupe.pending} awaiting a verdict`,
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
