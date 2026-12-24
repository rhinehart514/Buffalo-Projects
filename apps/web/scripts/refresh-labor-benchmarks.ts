#!/usr/bin/env tsx
/**
 * Refreshes the public labor-market benchmarks that market coverage is
 * measured against:
 *
 *   pnpm jobs:benchmarks
 *
 * Employment is BLS QCEW for the eight WNY counties, the latest quarter
 * published (third month of the quarter). Openings rates are BLS JOLTS,
 * national and seasonally adjusted, read from FRED's CSV download. Neither
 * needs a key; both are public domain. Writes src/data/labor-benchmarks.json.
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { atomicJsonWrite } from "./atomic-write";

import {
  BENCHMARK_INDUSTRIES,
  JOLTS_SERIES,
  LaborBenchmarksSchema,
  WNY_COUNTY_FIPS,
  type LaborBenchmarks,
} from "../src/reports/marketCoverage";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT = join(appRoot, "src", "data", "labor-benchmarks.json");

async function text(url: string): Promise<string | null> {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  return response.ok ? response.text() : null;
}

function parseCsv(body: string): Array<Record<string, string>> {
  const [header, ...lines] = body.trim().split(/\r?\n/u);
  const columns = header!.split(",").map((cell) => cell.replaceAll('"', ""));
  return lines.map((line) => {
    const cells = line.split(",").map((cell) => cell.replaceAll('"', ""));
    return Object.fromEntries(columns.map((column, i) => [column, cells[i]!]));
  });
}

/** The newest QCEW quarter published for the first county, newest first. */
async function latestQuarter(): Promise<{ year: number; quarter: number }> {
  const now = new Date();
  for (let back = 0; back < 8; back += 1) {
    const index =
      now.getUTCFullYear() * 4 + Math.floor(now.getUTCMonth() / 3) - back;
    const year = Math.floor(index / 4);
    const quarter = (index % 4) + 1;
    const body = await text(qcewUrl(year, quarter, WNY_COUNTY_FIPS[0]!.fips));
    if (body && body.includes("area_fips")) {
      return { year, quarter };
    }
  }
  throw new Error("No QCEW quarter published in the last two years");
}

function qcewUrl(year: number, quarter: number, fips: string): string {
  return `https://data.bls.gov/cew/data/api/${year}/${quarter}/area/${fips}.csv`;
}

const { year, quarter } = await latestQuarter();
const employment: Record<string, number> = {};
for (const county of WNY_COUNTY_FIPS) {
  const body = await text(qcewUrl(year, quarter, county.fips));
  if (!body) {
    throw new Error(`QCEW ${year}Q${quarter} missing for ${county.name}`);
  }
  for (const row of parseCsv(body)) {
    const level = Number(row["month3_emplvl"] ?? 0);
    for (const [industry, match] of Object.entries(BENCHMARK_INDUSTRIES)) {
      if (
        (match.ownership as readonly string[]).includes(row["own_code"]!) &&
        row["industry_code"] === match.naics
      ) {
        employment[industry] = (employment[industry] ?? 0) + level;
      }
    }
  }
}

const openingsRates: Record<string, number> = {};
let month = "";
for (const series of Object.keys(JOLTS_SERIES)) {
  const body = await text(
    `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${series}`,
  );
  const latest = body
    ?.trim()
    .split(/\r?\n/u)
    .slice(1)
    .map((line) => line.split(","))
    .filter(([, value]) => value && value !== ".")
    .at(-1);
  if (!latest) {
    throw new Error(`FRED returned no data for ${series}`);
  }
  openingsRates[series] = Number(latest[1]);
  month = month > latest[0]! ? month : latest[0]!.slice(0, 7);
}

const benchmarks: LaborBenchmarks = LaborBenchmarksSchema.parse({
  retrievedAt: new Date().toISOString(),
  employment: {
    source: "BLS Quarterly Census of Employment and Wages",
    period: `${year}-Q${quarter}`,
    counties: WNY_COUNTY_FIPS.map((county) => county.name),
    byIndustry: employment,
  },
  openings: {
    source: "BLS Job Openings and Labor Turnover Survey, via FRED",
    period: month,
    ratePercent: openingsRates,
  },
});
atomicJsonWrite(OUTPUT, benchmarks);
console.log(
  `Wrote ${OUTPUT}: QCEW ${year}-Q${quarter}, JOLTS ${month}, ${employment["total"]} WNY jobs`,
);
