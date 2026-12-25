#!/usr/bin/env tsx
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
import { EVENTS_USER_AGENT } from "../src/events/sourceTransport";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { bundledSnapshotFile } from "../src/data/bundledSnapshots";
import { parseCuratedEvents } from "../src/events/curated";
import { refreshEvents, type RegistryRead } from "../src/events/refreshEvents";
import { EventsArtifactSchema } from "../src/events/schema";
import { sourcePageReader } from "../src/events/sourcePage";
import { fileSourcePageCache } from "../src/events/sourcePageFileCache";
import { createEventSourceStore } from "../src/events/sourceStore";
import {
  adminDb,
  isFirebaseAdminConfigured,
} from "../src/services/firebaseAdmin";
import { fileExtractionCache } from "../src/services/groundedExtraction";
import { jevRunner, type JevRunner } from "../src/services/jev";
import { atomicJsonWrite } from "./atomic-write";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const csvPath = join(appRoot, "scripts", "data", "local-events-directory.csv");
const artifactPath = join(appRoot, bundledSnapshotFile("events"));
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
  userAgent: `${EVENTS_USER_AGENT} (+https://buffaloprojects.com/methodology/jobs-and-events)`,
  cache: sourcePageCache,
  maxReads: MAX_SOURCE_PAGE_READS,
});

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

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const now = new Date();
  const csvRecords = parseCuratedEvents(readFileSync(csvPath, "utf8"), (path) =>
    existsSync(join(appRoot, "public", path.slice(1))),
  );
  const registry = await readRegistry();
  const { artifact, report, failed } = await refreshEvents({
    csvRecords,
    previous: EventsArtifactSchema.parse(
      JSON.parse(readFileSync(artifactPath, "utf8")),
    ).records,
    registry,
    now,
    mode: dryRun ? "dry-run" : "refresh",
    run: jev,
    cache: extractionCache,
    sourcePagesEnabled,
    sourcePages,
    jevLatenciesMs,
  });
  atomicJsonWrite(reportPath, report);
  if (sourcePagesEnabled) {
    sourcePageCache.save(now);
  }
  if (!dryRun) {
    atomicJsonWrite(artifactPath, artifact);
  }

  const {
    feedRuns: runs,
    dedupe,
    curatedChecks,
    builderFitUnscored: unscored,
  } = report;
  const stats = {
    meetupVenues: report.sourcePages.meetupVenues,
    lumaFailures: report.sourcePages.lumaFailures,
  };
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
    `source pages: ${report.sourcePages.networkReads} fetched; Meetup venues ${venues.filled} filled, ${venues.unavailable} "Venue on Meetup", ${venues.cancelled} cancelled; Luma item lists ${stats.lumaFailures.length ? `failed for ${stats.lumaFailures.join("; ")}` : "read"}`,
  );
  console.log(
    `curated re-check ${curatedChecks.status}: ${curatedChecks.checked} rows, ${curatedChecks.read} read, ${curatedChecks.gone} gone, ${curatedChecks.failed} unreadable, ${curatedChecks.hidden} hidden, ${curatedChecks.flagged.length} flagged`,
  );
  console.log(
    `jev: ${report.jev.total.calls} calls, ${report.jev.total.cacheHits} cache hits, ${report.jev.total.inputTokens + report.jev.total.outputTokens} tokens, p50 ${report.jev.latencyMs.p50 ?? "-"}ms p95 ${report.jev.latencyMs.p95 ?? "-"}ms, ~$${report.jev.estimatedCostUsd.toFixed(4)}; ${unscored} records without a builder-fit score`,
  );
  console.log(
    `registry ${report.registry.status}: ${report.registry.approvedSourceCount} approved sources, ${report.registry.adminEventCount} admin events${report.registry.reason ? ` (${report.registry.reason}; kept ${report.registry.retainedRecordCount} previous records)` : ""}`,
  );
  console.log(
    `${artifact.records.length} records (${csvRecords.length} curated) ${dryRun ? "[dry run]" : `-> ${artifactPath}`}`,
  );
  if (failed) {
    process.exitCode = 1;
  }
}

await main();
