#!/usr/bin/env tsx
/**
 * Rebuilds src/data/buffalo-events.json from the curated directory CSV plus
 * the reviewed calendar feeds in src/events/feeds.ts.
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

import { EVENT_FEEDS, type EventFeed } from "../src/events/feeds";
import { parseCuratedEvents } from "../src/events/curated";
import { parseIcsFeed, type FeedParseResult } from "../src/events/ics";
import { mergeEventRecords, type FeedAttempt } from "../src/events/merge";
import { extractPageEvents } from "../src/events/pageEvents";
import { EventsArtifactSchema } from "../src/events/schema";
import { fetchTextWithStatus } from "../src/jobs/collectors/http";
import { fileExtractionCache } from "../src/services/groundedExtraction";
import { isOpenAiConfigured } from "../src/services/openaiClient";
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

interface ExtractionStats {
  calls: number;
  cacheHits: number;
  inputTokens: number;
  outputTokens: number;
}

async function readFeed(
  feed: EventFeed,
  now: Date,
  stats: ExtractionStats,
): Promise<FeedParseResult> {
  const response = await fetchTextWithStatus(feed.url, {
    allowedHosts: feed.allowedHosts,
    allowedHostRelation: "exact",
    userAgent: USER_AGENT,
    headers: {
      Accept: feed.format === "ics" ? "text/calendar, */*;q=0.1" : "text/html",
    },
    timeoutMs: 20_000,
    maxResponseBytes: 4_000_000,
  });
  if (feed.format === "ics") {
    return parseIcsFeed(response.text, feed, now);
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
  stats: ExtractionStats,
): Promise<FeedAttempt> {
  const attemptedAt = now.toISOString();
  if (feed.format === "page" && !isOpenAiConfigured()) {
    return {
      feed,
      attemptedAt,
      outcome: { ok: false, skipped: true, error: "OPENAI_API_KEY is not set" },
    };
  }
  try {
    return {
      feed,
      attemptedAt,
      outcome: { ok: true, result: await readFeed(feed, now, stats) },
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
  const extraction: ExtractionStats = {
    calls: 0,
    cacheHits: 0,
    inputTokens: 0,
    outputTokens: 0,
  };
  const attempts = await Promise.all(
    EVENT_FEEDS.map((feed) => attemptFeed(feed, now, extraction)),
  );
  const { records, runs } = mergeEventRecords({ curated, attempts, previous });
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
    extraction,
    feedRuns: runs,
  });
  if (!dryRun) {
    atomicJsonWrite(artifactPath, artifact);
  }

  for (const run of runs) {
    const detail = run.reason ?? `${run.rejected.length} rejected`;
    console.log(
      `${run.status.padEnd(8)} ${String(run.published).padStart(3)} ${run.feedId} (${detail})`,
    );
  }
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
