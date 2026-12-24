#!/usr/bin/env tsx
/**
 * Freezes a WNY Tech Hiring Pulse edition from the committed job history.
 *
 *   pnpm jobs:pulse --edition=2026-10 --commit=<sha> --published=2026-11-03
 *
 * Writes src/data/reports/tech-pulse-<edition>.json (the page's figures) and
 * public/reports/tech-hiring-pulse-<edition>.csv (its aggregate tables), and
 * regenerates the artifact and compact public-metadata registries. Rerunning with the same
 * commit reproduces the same edition, with the corrections every edition
 * carries (`correctJobHistory`): opted-out employers are left out, and pay
 * that may have been a Consider estimate is kept only when the working-tree
 * history read the same range after the fix.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { atomicJsonWrite, atomicWrite } from "./atomic-write";

import { bundledSnapshotFile } from "../src/data/bundledSnapshots";
import {
  correctJobHistory,
  JobHistorySchema,
} from "../src/jobs/history/jobHistory";
import {
  TechPulseEditionSchema,
  buildTechPulseEdition,
  techPulseCsv,
} from "../src/reports/techPulse";

import { techPulseReport } from "../src/reports/techPulseRegistry";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const HISTORY_PATH = `apps/web/${bundledSnapshotFile("jobHistory")}`;

function argument(name: string): string {
  const prefix = `--${name}=`;
  const value = process.argv
    .find((entry) => entry.startsWith(prefix))
    ?.slice(prefix.length);
  if (!value) {
    throw new Error(`Missing --${name}=`);
  }
  return value;
}

const edition = argument("edition");
const commit = argument("commit");
const publishedOn = argument("published");
if (!/^\d{4}-\d{2}$/.test(edition)) {
  throw new Error(`--edition must be YYYY-MM, got ${edition}`);
}

const sourceCommit = execFileSync("git", ["rev-parse", commit], {
  cwd: appRoot,
  encoding: "utf8",
}).trim();
const verified = JobHistorySchema.parse(
  JSON.parse(
    readFileSync(join(appRoot, bundledSnapshotFile("jobHistory")), "utf8"),
  ),
);
const history = correctJobHistory(
  JobHistorySchema.parse(
    JSON.parse(
      execFileSync("git", ["show", `${sourceCommit}:${HISTORY_PATH}`], {
        cwd: appRoot,
        encoding: "utf8",
        maxBuffer: 256 * 1024 * 1024,
      }),
    ),
  ),
  verified,
);

const report = buildTechPulseEdition(history, {
  edition,
  publishedOn,
  rebuiltOn: new Date().toISOString().slice(0, 10),
  sourceCommit,
});

atomicJsonWrite(
  join(appRoot, "src", "data", "reports", `tech-pulse-${edition}.json`),
  report,
);
atomicWrite(
  join(appRoot, "public", "reports", `tech-hiring-pulse-${edition}.csv`),
  techPulseCsv(report),
);

const pulseFiles = readdirSync(join(appRoot, "src", "data", "reports"))
  .filter((name) => /^tech-pulse-\d{4}-\d{2}\.json$/u.test(name))
  .sort();
const pulses = pulseFiles.map((name) =>
  TechPulseEditionSchema.parse(
    JSON.parse(
      readFileSync(join(appRoot, "src", "data", "reports", name), "utf8"),
    ),
  ),
);
atomicWrite(
  join(appRoot, "src", "data", "reports", "techPulseEditionFiles.ts"),
  pulseFiles
    .map((name, index) => `import pulse${index} from "./${name}";`)
    .join("\n") +
    `\nexport const TECH_PULSE_EDITION_FILES: readonly unknown[] = [${pulses.map((_, index) => `pulse${index}`).join(", ")}];\n`,
);
atomicWrite(
  join(appRoot, "src", "data", "reports", "techPulseReportIndex.ts"),
  `export const TECH_PULSE_REPORT_INDEX = ${JSON.stringify(pulses.map(techPulseReport), null, 2)};\n`,
);

console.log(
  `tech-hiring-pulse ${edition} (${report.kind}): ${report.tech.active} tech of ${report.all.active} postings, ${report.coding.uncoded} uncoded, from ${sourceCommit.slice(0, 9)}`,
);
