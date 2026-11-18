#!/usr/bin/env tsx
/**
 * How many published jobs state each posting fact, as the snapshot stores
 * them and as the current code readers (src/jobs/postingStatements.ts) read
 * the published descriptions. Read-only; no model is called.
 *
 *   pnpm --filter @buffalo/web exec tsx scripts/jobs-posting-facts.ts
 *   … --snapshot=PATH --descriptions=PATH   measure another published copy
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { JobDescriptionsSchema } from "../src/jobs/descriptionsSchema";
import {
  allStatements,
  checkedStatements,
  checkedWorkMode,
  PUBLISHED_STATEMENTS,
  STATEMENT_FIELDS,
  type StatementFacts,
} from "../src/jobs/postingStatements";
import { PublishedJobsSnapshotSchema } from "../src/jobs/schema";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "../src/data");

function argument(name: string): string | null {
  const prefix = `--${name}=`;
  return (
    process.argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) ??
    null
  );
}

const snapshot = PublishedJobsSnapshotSchema.parse(
  JSON.parse(
    readFileSync(
      argument("snapshot") ?? join(dataDir, "jobs-snapshot.json"),
      "utf8",
    ),
  ),
);
const descriptions = new Map(
  JobDescriptionsSchema.parse(
    JSON.parse(
      readFileSync(
        argument("descriptions") ?? join(dataDir, "job-descriptions.json"),
        "utf8",
      ),
    ),
  ).descriptions.map(({ id, text }) => [id, text]),
);

const stated = (
  facts: Partial<StatementFacts>,
  field: keyof StatementFacts,
) => {
  const value = facts[field];
  return Array.isArray(value) ? value.length > 0 : value != null;
};

// employmentType is the published field: the hiring system's, else the reader's.
const STATEMENTS = STATEMENT_FIELDS.filter(
  (field) => field !== "employmentType",
);
const FIELDS = ["workMode", "employmentType", ...STATEMENTS] as const;
type Field = (typeof FIELDS)[number];
const before = new Map<Field, number>(FIELDS.map((field) => [field, 0]));
const after = new Map<Field, number>(FIELDS.map((field) => [field, 0]));
const add = (counts: Map<Field, number>, field: Field, yes: boolean) =>
  counts.set(field, (counts.get(field) ?? 0) + (yes ? 1 : 0));
for (const job of snapshot.jobs) {
  const markdown = job.id ? (descriptions.get(job.id) ?? null) : null;
  const posting = { title: job.title, markdown };
  const read = checkedStatements(allStatements(posting), posting);
  add(before, "workMode", job.facts.workMode !== null);
  add(
    after,
    "workMode",
    job.workMode !== "unknown" || checkedWorkMode(posting) !== null,
  );
  add(before, "employmentType", job.employmentType !== "unknown");
  add(
    after,
    "employmentType",
    job.employmentType !== "unknown" ||
      allStatements(posting).employmentType !== null,
  );
  for (const field of STATEMENTS) {
    add(before, field, stated(job.facts, field));
    add(after, field, stated(read, field));
  }
}

const total = snapshot.jobs.length;
const percent = (count: number) =>
  `${((count / Math.max(total, 1)) * 100).toFixed(1)}%`;
console.log(
  `${total} jobs, ${descriptions.size} descriptions, snapshot ${snapshot.generatedAt}`,
);
console.log("| Fact | Stored | Read now | Published |");
console.log("| --- | --- | --- | --- |");
for (const field of FIELDS) {
  const published =
    field === "workMode" ||
    field === "employmentType" ||
    PUBLISHED_STATEMENTS[field]
      ? "yes"
      : "gated";
  const was = before.get(field) ?? 0;
  const now = after.get(field) ?? 0;
  console.log(
    `| ${field} | ${was} (${percent(was)}) | ${now} (${percent(now)}) | ${published} |`,
  );
}
