#!/usr/bin/env tsx

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { collectConsiderJobsResult } from "../src/jobs/collectors/consider";
import { normalizeJobPosting } from "../src/jobs/normalize";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const appRoot = join(scriptDir, "..");
const repoRoot = join(appRoot, "..", "..");
const checkedAt = new Date().toISOString();
const checkedDate = checkedAt.slice(0, 10);

const source = {
  sourceId: "43north-jobs-43north-org-jobs",
  organization: "43North",
  sourceUrl: "https://jobs.43north.org/jobs",
  sourceTier: "local-board" as const,
  sector: "technology" as const,
  geography: "43North startup and portfolio-company openings",
  platform: "Consider/Mendel Boards",
  verifiedAt: checkedDate,
};

const result = await collectConsiderJobsResult(
  {
    source,
    pageSize: 50,
    maxPages: 6,
    maxJobs: 300,
    verifyCanonicalDetails: false,
  },
  {
    timeoutMs: 30_000,
    maxResponseBytes: 4_000_000,
  },
);

const sourceTotal = result.evidence?.sourceTotal ?? null;
const acceptingCount = result.evidence?.acceptingCount ?? null;
if (
  sourceTotal === null ||
  acceptingCount !== sourceTotal ||
  result.jobs.length !== sourceTotal
) {
  throw new Error(
    `43North snapshot incomplete: source=${sourceTotal}, accepting=${acceptingCount}, collected=${result.jobs.length}`,
  );
}

const jobs = result.jobs.map((raw) => ({
  ...normalizeJobPosting({ ...raw, freshness: "current" }),
  checkedAt,
  sourceReportedActive: true as const,
}));

for (const job of jobs) {
  if (!job.id || !job.title || !job.employer || !job.applicationUrl) {
    throw new Error(
      `43North snapshot contains an incomplete job: ${job.externalId}`,
    );
  }
}

const metadata = {
  source: "43North",
  sourceUrl: source.sourceUrl,
  checkedAt,
  statusBasis: "applicationWindow.status=accepting at the source",
  independentlyVerified: false,
  postingCount: jobs.length,
  pagesFetched: result.pagesFetched,
};

const jsonPath = join(
  repoRoot,
  "gtm",
  "jobs-research",
  "wave12-43north-snapshot.json",
);
const runtimeJsonPath = join(appRoot, "src", "data", "43north-jobs.json");
mkdirSync(dirname(jsonPath), { recursive: true });
mkdirSync(dirname(runtimeJsonPath), { recursive: true });
writeFileSync(
  jsonPath,
  `${JSON.stringify({ metadata, jobs }, null, 2)}\n`,
  "utf8",
);
writeFileSync(
  runtimeJsonPath,
  `${JSON.stringify({ metadata, jobs })}\n`,
  "utf8",
);

console.log(JSON.stringify(metadata, null, 2));
