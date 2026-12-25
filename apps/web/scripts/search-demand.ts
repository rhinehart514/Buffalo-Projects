#!/usr/bin/env tsx
/**
 * Aggregates the last 28 days of public search demand into typed intents and
 * zero/low-result gaps, and adds up the daily counts of searches that found
 * little or nothing on every public search.
 *
 *   pnpm data:demand            write artifacts/search-demand.json and the admin
 *                               report (searchDemandReports/latest); delete logs
 *                               and counts older than 30 days
 *   pnpm data:demand --dry-run  write the artifact only
 *
 * Needs FIREBASE_SERVICE_ACCOUNT_BASE64. TYPESAFE_API_KEY lets Jev classify
 * each distinct search shape; without it every shape is "unclear".
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  aggregateDemand,
  DEMAND,
  DEMAND_REPORT_PATH,
} from "../src/demand/aggregate";
import { aggregateLookedFor } from "../src/demand/lookedForReport";
import {
  SEARCH_MISS_COLLECTION,
  SearchMissDaySchema,
} from "../src/demand/lookedForStore";
import {
  DEMAND_RETENTION_DAYS,
  SEARCH_DEMAND_COLLECTION,
} from "../src/demand/signal";
import { SearchDemandSignalSchema } from "../src/demand/contracts";
import { adminDb } from "../src/services/firebaseAdmin";
import { fileExtractionCache } from "../src/services/groundedExtraction";
import { emptyJevStats, jevRunner, rateLimited } from "../src/services/jev";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT_PATH = join(appRoot, "artifacts", "search-demand.json");
const DAY_MS = 86_400_000;

function daysBefore(now: Date, days: number): string {
  return new Date(now.getTime() - days * DAY_MS).toISOString().slice(0, 10);
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const now = new Date();
  const until = now.toISOString().slice(0, 10);
  const since = daysBefore(now, DEMAND.windowDays - 1);
  const logs = adminDb.collection(SEARCH_DEMAND_COLLECTION);

  const snapshot = await logs.where("day", ">=", since).get();
  let unreadable = 0;
  const signals = snapshot.docs.flatMap((doc) => {
    const parsed = SearchDemandSignalSchema.safeParse(doc.data());
    if (!parsed.success) {
      unreadable += 1;
      return [];
    }
    return [parsed.data];
  });

  const counts = adminDb.collection(SEARCH_MISS_COLLECTION);
  const missDays = (await counts.where("day", ">=", since).get()).docs.flatMap(
    (doc) => {
      const parsed = SearchMissDaySchema.safeParse(doc.data());
      if (!parsed.success) {
        unreadable += 1;
        return [];
      }
      return [parsed.data];
    },
  );

  const stats = emptyJevStats();
  const live = jevRunner();
  const report = await aggregateDemand({
    signals,
    lookedFor: aggregateLookedFor(missDays),
    since,
    until,
    generatedAt: now.toISOString(),
    classify: {
      run: live ? rateLimited(live, 600) : null,
      cache: fileExtractionCache(join(appRoot, ".cache", "extractions")),
      stats,
    },
  });

  mkdirSync(dirname(OUTPUT_PATH), { recursive: true });
  writeFileSync(OUTPUT_PATH, `${JSON.stringify(report, null, 2)}\n`);

  let deleted = 0;
  if (!dryRun) {
    await adminDb.doc(DEMAND_REPORT_PATH).set(report);
    for (const collection of [logs, counts]) {
      const expired = await collection
        .where("day", "<", daysBefore(now, DEMAND_RETENTION_DAYS))
        .get();
      for (let index = 0; index < expired.docs.length; index += 400) {
        const batch = adminDb.batch();
        for (const doc of expired.docs.slice(index, index + 400)) {
          batch.delete(doc.ref);
        }
        await batch.commit();
      }
      deleted += expired.size;
    }
  }

  console.log(
    `${report.searches} searches, ${report.shapes} shapes, ${report.gaps.length} gaps (classifier ${report.classifier}; Jev calls ${stats.calls}, cache hits ${stats.cacheHits}); ${unreadable} unreadable, ${deleted} expired records deleted -> ${OUTPUT_PATH}`,
  );
}

await main();
