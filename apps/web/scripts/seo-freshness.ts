/**
 * Reports public write-ups that have gone stale: a monthly edition that was
 * never frozen, a guide past its review window, or a snapshot that stopped
 * refreshing. Exits 1 with a list when anything is late, so the daily
 * refresh log shows it.
 *
 *   pnpm seo:freshness [--now=2026-11-04]
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { z } from "zod";

import { AI_GUIDE_TEXT_REVIEWED_AT } from "../app/(public)/guides/_components/guideReviews";
import { checkFreshness, FRESHNESS_RULES } from "../src/ops/contentFreshness";

const DATA = path.resolve(import.meta.dirname, "../src/data");
const REPORTS = path.join(DATA, "reports");

function editions(prefix: string): string[] {
  const pattern = new RegExp(`^${prefix}-(\\d{4}-\\d{2})\\.json$`);
  return readdirSync(REPORTS).flatMap((file) => {
    const match = pattern.exec(file);
    return match ? [match[1]!] : [];
  });
}

const SnapshotStampSchema = z.object({ generatedAt: z.string() });

function generatedAt(file: string): string | null {
  try {
    const parsed = SnapshotStampSchema.safeParse(
      JSON.parse(readFileSync(path.join(DATA, file), "utf8")),
    );
    return parsed.success ? parsed.data.generatedAt : null;
  } catch {
    return null;
  }
}

const nowArg = process.argv.find((arg) => arg.startsWith("--now="));
const now = nowArg ? new Date(nowArg.slice("--now=".length)) : new Date();

const issues = checkFreshness(
  {
    jobsEditions: editions("jobs"),
    techPulseEditions: editions("tech-pulse"),
    guideReviews: AI_GUIDE_TEXT_REVIEWED_AT,
    snapshots: {
      "Jobs snapshot": generatedAt("jobs-snapshot.json"),
      "Events snapshot": generatedAt("buffalo-events.json"),
    },
  },
  now,
);

if (issues.length === 0) {
  console.log(
    `freshness: all write-ups current (${JSON.stringify(FRESHNESS_RULES)})`,
  );
} else {
  console.log(`freshness: ${issues.length} stale`);
  for (const issue of issues) {
    console.log(`  - ${issue.item}: ${issue.problem}`);
  }
  process.exitCode = 1;
}
