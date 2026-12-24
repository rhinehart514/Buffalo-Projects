#!/usr/bin/env tsx
/**
 * Checks a seeded sample of upcoming published events against each event's
 * own source page (its schema.org Event data) and prints the result. The
 * same categories as the 2026-10-19 manual audit: removed, cancelled, wrong
 * date, wrong end date, wrong time, wrong venue; plus, across the whole
 * population with no fetch, same-time-same-place duplicates and blank venues.
 *
 * Read-only by default: it prints Markdown and writes nothing.
 *
 *   pnpm events:audit                   sample up to 40 events in the next 30 days
 *   pnpm events:audit --sample=60       a larger sample
 *   pnpm events:audit --days=14         a shorter window
 *   pnpm events:audit --seed=2026-10-19 a named seed (default: today)
 *   pnpm events:audit --json            print JSON instead of Markdown
 *   pnpm events:audit --out=path.json   also write the JSON result to a file
 *
 * EVENTS_ACCURACY_AUDIT=off is the kill switch: it exits without fetching.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { bundledSnapshotFile } from "../src/data/bundledSnapshots";
import {
  auditEvent,
  auditPopulation,
  eventsAuditMarkdown,
  summarizeEventsAudit,
  type EventAuditResult,
} from "../src/events/accuracy";
import { buildPublishedEventsSnapshot } from "../src/events/pipeline";
import { EventsArtifactSchema } from "../src/events/schema";
import { sourcePageReader } from "../src/events/sourcePage";
import { seededRandom } from "../src/jobs/accuracy/sample";
import { todayIso } from "../src/time/buffaloDate";

import { atomicJsonWrite } from "./atomic-write";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const artifactPath = join(appRoot, bundledSnapshotFile("events"));

/** Identifies the audit to the organizers whose pages it reads. */
const USER_AGENT =
  "BuffaloProjectsAccuracyAudit/1.0 (+https://buffaloprojects.com/methodology/jobs-and-events)";

function flag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

function option(name: string): string | null {
  const prefix = `--${name}=`;
  return (
    process.argv
      .find((entry) => entry.startsWith(prefix))
      ?.slice(prefix.length) ?? null
  );
}

function positiveInt(name: string, fallback: number): number {
  const raw = option(name);
  if (raw === null) {
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`--${name} must be a positive whole number, got ${raw}`);
  }
  return value;
}

function shuffled<T>(items: readonly T[], seed: string): T[] {
  const random = seededRandom(seed);
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap]!, copy[index]!];
  }
  return copy;
}

async function main(): Promise<void> {
  if (process.env["EVENTS_ACCURACY_AUDIT"] === "off") {
    console.log("EVENTS_ACCURACY_AUDIT=off: the events audit is switched off.");
    return;
  }
  const today = todayIso();
  const days = positiveInt("days", 30);
  const sampleSize = positiveInt("sample", 40);
  const seed = option("seed") ?? `events-audit-${today}`;
  const artifact = EventsArtifactSchema.parse(
    JSON.parse(readFileSync(artifactPath, "utf8")),
  );
  const snapshot = buildPublishedEventsSnapshot(artifact.records, {
    generatedAt: artifact.generatedAt,
    today,
  });
  const population = auditPopulation(snapshot.events, today, days);
  const sample = shuffled(population, seed).slice(0, sampleSize);
  const quiet = flag("json");
  if (!quiet) {
    console.log(
      `Sampled ${sample.length} of ${population.length} events from ${today} through ${days} days; reading sources one host at a time.`,
    );
  }

  const read = sourcePageReader({ userAgent: USER_AGENT });
  const results: EventAuditResult[] = [];
  for (const [index, event] of sample.entries()) {
    const result = auditEvent(event, await read(event.sourceUrl), today);
    results.push(result);
    if (!quiet) {
      const note =
        result.verdict === "error"
          ? result.errors.map((error) => error.type).join(", ")
          : (result.note ?? "");
      console.log(
        `[${index + 1}/${sample.length}] ${result.verdict.padEnd(12)} ${event.id}${note ? ` (${note})` : ""}`,
      );
    }
  }

  const summary = summarizeEventsAudit(results, population, today);
  const output = {
    today,
    days,
    seed,
    snapshotGeneratedAt: artifact.generatedAt,
    population: population.length,
    summary,
    results,
  };
  if (quiet) {
    console.log(JSON.stringify(output, null, 2));
  } else {
    console.log(
      `\n${eventsAuditMarkdown(summary, results, { today, days, seed, population: population.length })}`,
    );
  }
  const out = option("out");
  if (out) {
    atomicJsonWrite(out, output);
    if (!quiet) {
      console.log(`\nWrote ${out}`);
    }
  }
  if (
    results.length > 0 &&
    results.every((result) => result.verdict === "unverifiable")
  ) {
    console.error("No source could be verified; check the network.");
    process.exitCode = 1;
  }
}

await main();
