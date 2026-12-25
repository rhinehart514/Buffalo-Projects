#!/usr/bin/env tsx
/**
 * Reads the public records that show places getting ready to open or grow in
 * Western New York, before any job is posted, and folds them into the
 * first-seen ledger in src/data/public-records.json:
 *
 *   pnpm records:refresh             read, fold and write
 *   pnpm records:refresh --dry-run   read and print the counts; write nothing
 *
 * Sources (src/publicRecords/sources.ts): NYS Liquor Authority pending
 * licenses (daily) and IDA project reports to the Authorities Budget Office
 * (annual), both from data.ny.gov without a key. SOCRATA_APP_TOKEN is
 * optional and only raises the anonymous rate limit.
 *
 * The daily refresh runs this only with PUBLIC_RECORDS_REFRESH=1 (see
 * scripts/refresh-data.sh). Exit codes: 0 every source read, 1 a source
 * failed or was held (the others are still written), 2 bad usage.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { atomicJsonWrite } from "./atomic-write";

import { bundledSnapshotFile } from "../src/data/bundledSnapshots";
import { publicRecordCounts } from "../src/publicRecords/counts";
import { refreshPublicRecords } from "../src/publicRecords/refresh";
import { PublicRecordsSnapshotSchema } from "../src/publicRecords/schema";
import { socrataClient } from "../src/publicRecords/socrata";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const unknown = args.filter(
  (argument) => argument !== "--dry-run" && !argument.startsWith("--output="),
);
if (unknown.length > 0) {
  console.error(`Unknown argument: ${unknown.join(" ")}`);
  process.exit(2);
}
const dryRun = args.includes("--dry-run");
const output = resolve(
  args.find((argument) => argument.startsWith("--output="))?.slice(9) ??
    join(appRoot, bundledSnapshotFile("publicRecords")),
);

const previous = existsSync(output)
  ? PublicRecordsSnapshotSchema.parse(JSON.parse(readFileSync(output, "utf8")))
  : null;

const { snapshot, reports } = await refreshPublicRecords({
  previous,
  client: socrataClient(fetch, {
    appToken: process.env["SOCRATA_APP_TOKEN"]?.trim() || undefined,
  }),
  now: new Date(),
});

for (const report of reports) {
  console.log(
    `${report.dataset}: ${report.status}, ${report.rows} rows, ${report.records} records, ${report.newRecords} new, ${report.leftList} left the list${report.error ? ` (${report.error})` : ""}`,
  );
  for (const reason of report.unreadable.slice(0, 5)) {
    console.log(`  unreadable: ${reason}`);
  }
}

const counts = publicRecordCounts(snapshot);
const { region, window } = counts.liquor;
console.log(
  `WNY liquor license applications pending ${region.pending} (${region.pendingOnPremises} on-premises); received ${window.start} to ${window.end}: ${region.received} (${region.receivedOnPremises} on-premises)`,
);
console.log(
  `WNY IDA projects in the latest reports: ${counts.ida.region.projectsReported}; approved in ${counts.ida.approvalYear ?? "n/a"}: ${counts.ida.region.projectsApproved}, original estimates of jobs to be created ${counts.ida.region.jobsToBeCreatedEstimate}`,
);

if (dryRun) {
  console.log("--dry-run: nothing written.");
} else {
  atomicJsonWrite(output, snapshot);
  console.log(`Wrote ${output}`);
}
process.exit(reports.every((report) => report.status === "read") ? 0 : 1);
