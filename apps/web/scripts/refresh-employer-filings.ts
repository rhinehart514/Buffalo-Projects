#!/usr/bin/env tsx
/**
 * Refreshes the list of Western New York employers that filed a benefit-plan
 * annual report with the U.S. Department of Labor:
 *
 *   pnpm jobs:employers            the 2024 plan year
 *   pnpm jobs:employers --year=2025
 *   pnpm jobs:employers --minimum=1 --out=<file>   every plan size, for the
 *                                                  employer list (jobs:frame)
 *
 * Reads the department's public bulk files for Form 5500 and Form 5500-SF
 * (about 170 MB together, no key), keeps single-employer plans filed from a
 * WNY town with at least 50 active participants, and keeps each employer's
 * largest plan. Writes src/data/employer-filings.json. Needs `unzip`.
 */
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { Writable } from "node:stream";
import { fileURLToPath } from "node:url";

import { parse } from "csv-parse";

import { isWnyLocationText } from "../src/places/geography";
import {
  EmployerFilingsSchema,
  type EmployerFiling,
} from "../src/organizations/employerFilings";

import { atomicJsonWrite } from "./atomic-write";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATASETS =
  "https://www.dol.gov/agencies/ebsa/about-ebsa/our-activities/public-disclosure/foia/form-5500-datasets";

const argument = (name: string) =>
  process.argv
    .find((value) => value.startsWith(`--${name}=`))
    ?.slice(name.length + 3);
const yearArgument = argument("year");
const year = Number(yearArgument ?? 2024);
if (!Number.isInteger(year) || year < 2009) {
  throw new Error(`Not a plan year: ${yearArgument}`);
}
const publishedFile = join(appRoot, "src", "data", "employer-filings.json");
const OUTPUT = argument("out") ?? publishedFile;
const MINIMUM_PARTICIPANTS = Number(argument("minimum") ?? 50);
if (!Number.isInteger(MINIMUM_PARTICIPANTS) || MINIMUM_PARTICIPANTS < 1) {
  throw new Error(`Not a plan size: ${argument("minimum")}`);
}
if (MINIMUM_PARTICIPANTS !== 50 && OUTPUT === publishedFile) {
  throw new Error("The published file holds plans of 50+: name another --out.");
}

/** The two forms name the same facts differently. */
const FORMS = [
  {
    file: `F_5500_${year}_Latest`,
    singleEmployerCode: "2",
    entity: "TYPE_PLAN_ENTITY_CD",
    name: "SPONSOR_DFE_NAME",
    ein: "SPONS_DFE_EIN",
    city: ["SPONS_DFE_LOC_US_CITY", "SPONS_DFE_MAIL_US_CITY"],
    state: ["SPONS_DFE_LOC_US_STATE", "SPONS_DFE_MAIL_US_STATE"],
    zip: ["SPONS_DFE_LOC_US_ZIP", "SPONS_DFE_MAIL_US_ZIP"],
    businessCode: "BUSINESS_CODE",
    participants: ["TOT_ACTIVE_PARTCP_CNT"],
  },
  {
    file: `F_5500_SF_${year}_Latest`,
    singleEmployerCode: "1",
    entity: "SF_PLAN_ENTITY_CD",
    name: "SF_SPONSOR_NAME",
    ein: "SF_SPONS_EIN",
    city: ["SF_SPONS_LOC_US_CITY", "SF_SPONS_US_CITY"],
    state: ["SF_SPONS_LOC_US_STATE", "SF_SPONS_US_STATE"],
    zip: ["SF_SPONS_LOC_US_ZIP", "SF_SPONS_US_ZIP"],
    businessCode: "SF_BUSINESS_CODE",
    participants: ["SF_TOT_ACT_PARTCP_EOY_CNT", "SF_TOT_ACT_PARTCP_BOY_CNT"],
  },
] as const;

type Row = Record<string, string | undefined>;
const first = (row: Row, columns: readonly string[]): string =>
  columns.map((column) => row[column]?.trim()).find(Boolean) ?? "";
const titleCase = (value: string): string =>
  value.toLowerCase().replace(/\b[a-z]/gu, (letter) => letter.toUpperCase());

const workDir = await mkdtemp(join(tmpdir(), "employer-filings-"));
/** One employer's largest plan, keyed by EIN (kept out of the written file). */
const byEmployer = new Map<string, EmployerFiling>();
try {
  for (const form of FORMS) {
    const url = `https://askebsa.dol.gov/FOIA%20Files/${year}/Latest/${form.file}.zip`;
    const response = await fetch(url, { signal: AbortSignal.timeout(600_000) });
    if (!response.ok || !response.body) {
      throw new Error(`${url} answered HTTP ${response.status}`);
    }
    const zipPath = join(workDir, `${form.file}.zip`);
    await response.body.pipeTo(Writable.toWeb(createWriteStream(zipPath)));

    // The archive also carries a layout file; only the CSV is the data.
    const unzip = spawn("unzip", ["-p", zipPath, "*.csv"], {
      stdio: ["ignore", "pipe", "inherit"],
    });
    const rows = unzip.stdout.pipe(
      parse({ columns: true, encoding: "latin1", relax_quotes: true }),
    );
    for await (const row of rows as AsyncIterable<Row>) {
      if (
        row[form.entity] !== form.singleEmployerCode ||
        first(row, form.state) !== "NY"
      ) {
        continue;
      }
      const city = titleCase(first(row, form.city));
      const participants = Number(first(row, form.participants));
      const name = row[form.name]?.trim();
      if (
        !name ||
        !Number.isInteger(participants) ||
        participants < MINIMUM_PARTICIPANTS ||
        !isWnyLocationText(`${city}, NY`)
      ) {
        continue;
      }
      const key = row[form.ein]?.trim() || name;
      if ((byEmployer.get(key)?.activeParticipants ?? 0) >= participants) {
        continue;
      }
      const businessCode = row[form.businessCode]?.trim() ?? "";
      byEmployer.set(key, {
        name,
        city,
        zip: first(row, form.zip).slice(0, 5),
        businessCode: /^\d{6}$/u.test(businessCode) ? businessCode : null,
        activeParticipants: participants,
      });
    }
  }
} finally {
  await rm(workDir, { recursive: true, force: true });
}

const filings = EmployerFilingsSchema.parse({
  source: DATASETS,
  planYear: year,
  retrievedAt: new Date().toISOString(),
  minimumParticipants: MINIMUM_PARTICIPANTS,
  filings: [...byEmployer.values()].sort(
    (left, right) =>
      right.activeParticipants - left.activeParticipants ||
      left.name.localeCompare(right.name),
  ),
});
atomicJsonWrite(OUTPUT, filings);
console.log(
  `Wrote ${filings.filings.length} WNY employers with ${MINIMUM_PARTICIPANTS}+ active participants (plan year ${year}) -> ${OUTPUT}`,
);
