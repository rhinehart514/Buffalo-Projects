#!/usr/bin/env tsx
/**
 * Reads the jobs and events refresh reports and writes a triage summary for
 * every source that failed, read partially, kept old records, or was skipped.
 *
 *   pnpm data:triage   -> artifacts/data-triage.md (issue body) and .json
 *
 * With TYPESAFE_API_KEY set, Jev chooses each cause from the typed runbook
 * and scores severity; the runbook supplies the fix and code copies the
 * evidence from the report. Without a key, or when Jev is unsure, known
 * failure patterns choose the cause instead.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import type { ZodType } from "zod";

import { EventsRefreshReportSchema } from "../src/events/refreshReport";
import { JobsRefreshReportSchema } from "../src/jobs/refreshReport";
import { fileExtractionCache } from "../src/services/groundedExtraction";
import { emptyJevStats, isJevConfigured, jevRunner } from "../src/services/jev";
import { renderTriageMarkdown } from "../src/triage/markdown";
import { selectTriageCases } from "../src/triage/reports";
import { triageCases } from "../src/triage/triage";

import { atomicJsonWrite, atomicWrite } from "./atomic-write";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const artifacts = join(appRoot, "artifacts");

function readReport<T>(name: string, schema: ZodType<T>): T | null {
  const path = join(artifacts, name);
  if (!existsSync(path)) {
    console.warn(`${name} not found; skipping`);
    return null;
  }
  return schema.parse(JSON.parse(readFileSync(path, "utf8")));
}

async function main(): Promise<void> {
  const jobs = readReport("jobs-refresh-report.json", JobsRefreshReportSchema);
  const events = readReport(
    "events-refresh-report.json",
    EventsRefreshReportSchema,
  );
  if (!jobs && !events) {
    throw new Error("No refresh reports found in artifacts/");
  }
  const jevConfigured = isJevConfigured();
  const stats = emptyJevStats();
  const entries = await triageCases(selectTriageCases(jobs, events), {
    run: jevRunner(),
    cache: fileExtractionCache(join(appRoot, ".cache", "extractions")),
    stats,
  });
  const generatedAt =
    [jobs?.generatedAt, events?.generatedAt]
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1) ?? new Date().toISOString();
  const validationErrors = jobs?.validationErrors ?? [];
  const completenessDrift = jobs?.completenessDrift ?? [];

  atomicWrite(
    join(artifacts, "data-triage.md"),
    renderTriageMarkdown({
      generatedAt,
      entries,
      validationErrors,
      completenessDrift,
      jevConfigured,
    }),
  );
  atomicJsonWrite(join(artifacts, "data-triage.json"), {
    generatedAt,
    attentionCount:
      entries.length + validationErrors.length + completenessDrift.length,
    entries,
    completenessDrift,
  });
  for (const entry of entries) {
    console.log(
      `${entry.case.status.padEnd(8)} ${entry.analysis.basis.padEnd(5)} ${entry.analysis.cause.padEnd(19)} ${entry.analysis.severity?.toFixed(2) ?? "-"} ${entry.case.pipeline}/${entry.case.sourceId}${entry.jevFallback ? ` (${entry.jevFallback})` : ""}`,
    );
  }
  console.log(
    `${entries.length} sources, ${validationErrors.length} validation errors, ${completenessDrift.length} completeness drops -> artifacts/data-triage.md (Jev calls ${stats.calls}, cache hits ${stats.cacheHits}, tokens ${stats.inputTokens}/${stats.outputTokens})`,
  );
}

await main();
