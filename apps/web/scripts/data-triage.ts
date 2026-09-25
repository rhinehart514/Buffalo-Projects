#!/usr/bin/env tsx
/**
 * Reads the jobs and events refresh reports and writes a triage summary for
 * every source that failed, read partially, kept old records, or was skipped.
 *
 *   pnpm data:triage   -> artifacts/data-triage.md (issue body) and .json
 *
 * With OPENAI_API_KEY set, a model proposes each cause and fix; its answer is
 * kept only when every evidence quote is found in the report. Without a key,
 * or when an answer is rejected, known failure patterns are used instead.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import type { ZodType } from "zod";

import { fileExtractionCache } from "../src/services/groundedExtraction";
import { isOpenAiConfigured } from "../src/services/openaiClient";
import { renderTriageMarkdown } from "../src/triage/markdown";
import {
  EventsRefreshReportSchema,
  JobsRefreshReportSchema,
  selectTriageCases,
} from "../src/triage/reports";
import { triageCases } from "../src/triage/triage";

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
  const modelConfigured = isOpenAiConfigured();
  const entries = await triageCases(selectTriageCases(jobs, events), {
    useModel: modelConfigured,
    cache: fileExtractionCache(join(appRoot, ".cache", "extractions")),
  });
  const generatedAt =
    [jobs?.generatedAt, events?.generatedAt]
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1) ?? new Date().toISOString();
  const validationErrors = jobs?.validationErrors ?? [];

  mkdirSync(artifacts, { recursive: true });
  writeFileSync(
    join(artifacts, "data-triage.md"),
    renderTriageMarkdown({
      generatedAt,
      entries,
      validationErrors,
      modelConfigured,
    }),
    "utf8",
  );
  writeFileSync(
    join(artifacts, "data-triage.json"),
    `${JSON.stringify({ generatedAt, attentionCount: entries.length + validationErrors.length, entries }, null, 2)}\n`,
    "utf8",
  );
  for (const entry of entries) {
    console.log(
      `${entry.case.status.padEnd(8)} ${entry.analysis.basis.padEnd(5)} ${entry.case.pipeline}/${entry.case.sourceId}${entry.rejectedModelAnswer ? ` (rejected: ${entry.rejectedModelAnswer})` : ""}`,
    );
  }
  console.log(
    `${entries.length} sources, ${validationErrors.length} validation errors -> artifacts/data-triage.md`,
  );
}

await main();
