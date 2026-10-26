#!/usr/bin/env tsx
/**
 * Prints, per source, how many published jobs leave work mode and employment
 * type unknown before and after the code statement readers
 * (src/jobs/statedWorkMode.ts, src/jobs/statedEmploymentType.ts) run over the
 * published descriptions. Read-only.
 *
 *   pnpm --filter @buffalo/web exec tsx scripts/jobs-stated-fields.ts
 *   … --snapshot=PATH --descriptions=PATH   measure another published copy
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { JobDescriptionsSchema } from "../src/jobs/descriptionsSchema";
import { PublishedJobsSnapshotSchema } from "../src/jobs/schema";
import { statedFieldsCoverage } from "../src/jobs/statedFieldsCoverage";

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

const rows = statedFieldsCoverage(snapshot.jobs, descriptions);
const percent = (part: number, whole: number) =>
  whole === 0 ? "-" : `${Math.round((part / whole) * 100)}%`;
const total = rows.reduce(
  (sum, row) => ({
    jobs: sum.jobs + row.jobs,
    modeBefore: sum.modeBefore + row.workModeUnknownBefore,
    modeAfter: sum.modeAfter + row.workModeUnknownAfter,
    overrides: sum.overrides + row.workModeOverridesClassification,
    statedBefore: sum.statedBefore + row.workModeStatedBefore,
    statedAfter: sum.statedAfter + row.workModeStatedAfter,
    typeBefore: sum.typeBefore + row.employmentTypeUnknownBefore,
    typeAfter: sum.typeAfter + row.employmentTypeUnknownAfter,
  }),
  {
    jobs: 0,
    modeBefore: 0,
    modeAfter: 0,
    overrides: 0,
    statedBefore: 0,
    statedAfter: 0,
    typeBefore: 0,
    typeAfter: 0,
  },
);

console.log(
  `Snapshot ${snapshot.generatedAt}: ${total.jobs} jobs, ${descriptions.size} descriptions`,
);
console.log(
  "| Source | Jobs | Work mode unknown before | after | Work mode stated before | after | Employment type unknown before | after |",
);
console.log("|---|---:|---:|---:|---:|---:|---:|---:|");
for (const row of rows) {
  console.log(
    `| ${row.sourceId} | ${row.jobs} | ${row.workModeUnknownBefore} (${percent(row.workModeUnknownBefore, row.jobs)}) | ${row.workModeUnknownAfter} (${percent(row.workModeUnknownAfter, row.jobs)}) | ${row.workModeStatedBefore} | ${row.workModeStatedAfter} | ${row.employmentTypeUnknownBefore} (${percent(row.employmentTypeUnknownBefore, row.jobs)}) | ${row.employmentTypeUnknownAfter} (${percent(row.employmentTypeUnknownAfter, row.jobs)}) |`,
  );
}
console.log(
  `| All | ${total.jobs} | ${total.modeBefore} (${percent(total.modeBefore, total.jobs)}) | ${total.modeAfter} (${percent(total.modeAfter, total.jobs)}) | ${total.statedBefore} | ${total.statedAfter} | ${total.typeBefore} (${percent(total.typeBefore, total.jobs)}) | ${total.typeAfter} (${percent(total.typeAfter, total.jobs)}) |`,
);
console.log(
  `Work mode stated by the posting or its hiring system (quote-backed or field), not a Jev decision: ${total.statedBefore} (${percent(total.statedBefore, total.jobs)}) before, ${total.statedAfter} (${percent(total.statedAfter, total.jobs)}) after`,
);
console.log(
  `Stated work mode differing from an accepted Jev classification it would replace: ${total.overrides}`,
);
