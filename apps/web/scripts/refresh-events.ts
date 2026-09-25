#!/usr/bin/env tsx
/**
 * Rebuilds src/data/buffalo-events.json from the curated directory CSV plus
 * the reviewed calendar feeds in src/events/feeds.ts. Broad feeds are
 * filtered for relevance, and cross-source duplicates are merged, under
 * quote-checked model verdicts; without OPENAI_API_KEY only cached verdicts
 * are used and anything still undecided keeps its previous state.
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
import { EVENT_FEEDS, type EventFeed } from "../src/events/feeds";
import {
  localDate,
  parseIcsFeed,
  type FeedParseResult,
} from "../src/events/ics";
import { mergeEventRecords, type FeedAttempt } from "../src/events/merge";
import { extractPageEvents } from "../src/events/pageEvents";
import { classifyFeedRelevance } from "../src/events/relevance";
import { EventsArtifactSchema } from "../src/events/schema";
import { parseSquarespaceEvents } from "../src/events/squarespace";
import { fetchTextWithStatus } from "../src/jobs/collectors/http";
import {
  fileExtractionCache,
  type BatchStats,
} from "../src/services/groundedExtraction";
import {
  createStructuredResponse,
  isOpenAiConfigured,
} from "../src/services/openaiClient";
import { htmlToMarkdown } from "../src/services/pageText";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const csvPath = join(appRoot, "..", "..", "gtm", "local-events-directory.csv");
const artifactPath = join(appRoot, "src", "data", "buffalo-events.json");
const reportPath = join(appRoot, "artifacts", "events-refresh-report.json");
const extractionCache = fileExtractionCache(
  join(appRoot, ".cache", "extractions"),
);

const USER_AGENT = "BuffaloProjectsEventsCollector/1.0";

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

async function readFeed(
  feed: EventFeed,
  now: Date,
  stats: BatchStats,
): Promise<FeedParseResult> {
  const response = await fetchTextWithStatus(feed.url, {
    allowedHosts: feed.allowedHosts,
    allowedHostRelation: "exact",
    userAgent: USER_AGENT,
    headers: {
      Accept: feed.format === "ics" ? "text/calendar, */*;q=0.1" : "text/html",
    },
    timeoutMs: 30_000,
    maxResponseBytes: 4_000_000,
  });
  if (feed.format === "ics") {
    return parseIcsFeed(response.text, feed, now);
  }
  if (feed.format === "squarespace") {
    return parseSquarespaceEvents(response.text, feed, now);
  }
  const { result, cached, usage } = await extractPageEvents({
    markdown: htmlToMarkdown(response.text, feed.url),
    feed,
    now,
    cache: extractionCache,
  });
  stats.calls += 1;
  stats.cacheHits += cached ? 1 : 0;
  stats.inputTokens += usage?.inputTokens ?? 0;
  stats.outputTokens += usage?.outputTokens ?? 0;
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
    const read = await readFeed(feed, now, stats.extraction);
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
  const curated = parseCuratedEvents(readFileSync(csvPath, "utf8"), (path) =>
    existsSync(join(appRoot, "public", path.slice(1))),
  );
  const previous = EventsArtifactSchema.parse(
    JSON.parse(readFileSync(artifactPath, "utf8")),
  ).records;
  const stats = { extraction: emptyStats(), classification: emptyStats() };
  const attempts = await Promise.all(
    EVENT_FEEDS.map((feed) => attemptFeed(feed, now, stats)),
  );
  const merged = mergeEventRecords({ curated, attempts, previous });
  const { runs } = merged;
  const { records, report: dedupe } = await dedupeEvents({
    records: merged.records,
    feeds: EVENT_FEEDS,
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
    curatedRecordCount: curated.length,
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
    `${records.length} records (${curated.length} curated) ${dryRun ? "[dry run]" : `-> ${artifactPath}`}`,
  );
  if (
    runs.every((run) => run.status === "failed" || run.status === "skipped")
  ) {
    process.exitCode = 1;
  }
}

await main();
