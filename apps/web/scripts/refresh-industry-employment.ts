#!/usr/bin/env tsx
/**
 * Refreshes jobs, establishments and weekly pay by industry for the eight WNY
 * counties:
 *
 *   pnpm jobs:industries
 *
 * Reads the newest quarter BLS has published in its Quarterly Census of
 * Employment and Wages open files, one per county, and the bureau's industry
 * titles. No key; public domain. Writes src/data/industry-employment.json.
 * A figure the bureau withholds is written as null, never filled in.
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { atomicWrite } from "./atomic-write";

import {
  IndustryEmploymentSchema,
  type IndustryEmployment,
  type IndustryRow,
} from "../src/reports/industryEmployment";
import { WNY_COUNTY_FIPS } from "../src/reports/marketCoverage";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT = join(appRoot, "src", "data", "industry-employment.json");
const TITLES_URL =
  "https://data.bls.gov/cew/doc/titles/industry/industry_titles.csv";

/** QCEW aggregation levels: county total, by ownership, then NAICS sector to 6-digit. */
const COUNTY_TOTAL = "70";
const BY_OWNERSHIP = "71";
const NAICS_LEVELS = new Set(["74", "75", "76", "77", "78"]);
const PRIVATE = "5";
const GOVERNMENT = new Set(["1", "2", "3"]);

async function text(url: string): Promise<string | null> {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  return response.ok ? response.text() : null;
}

/** One CSV line into cells; titles carry commas inside quotes. */
function cells(line: string): string[] {
  const out: string[] = [];
  let cell = "";
  let quoted = false;
  for (const char of line) {
    if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      out.push(cell);
      cell = "";
    } else {
      cell += char;
    }
  }
  out.push(cell);
  return out;
}

function parseCsv(body: string): Array<Record<string, string>> {
  const [header, ...lines] = body.trim().split(/\r?\n/u);
  const columns = cells(header!);
  return lines.map((line) => {
    const row = cells(line);
    return Object.fromEntries(columns.map((column, i) => [column, row[i]!]));
  });
}

function qcewUrl(year: number, quarter: number, fips: string): string {
  return `https://data.bls.gov/cew/data/api/${year}/${quarter}/area/${fips}.csv`;
}

/** The newest quarter whose file holds that quarter's rows for the first county. */
async function latestQuarter(): Promise<{ year: number; quarter: number }> {
  const now = new Date();
  for (let back = 0; back < 8; back += 1) {
    const index =
      now.getUTCFullYear() * 4 + Math.floor(now.getUTCMonth() / 3) - back;
    const year = Math.floor(index / 4);
    const quarter = (index % 4) + 1;
    const body = await text(qcewUrl(year, quarter, WNY_COUNTY_FIPS[0]!.fips));
    const first = body ? parseCsv(body)[0] : undefined;
    if (first?.["year"] === String(year) && first["qtr"] === String(quarter)) {
      return { year, quarter };
    }
  }
  throw new Error("No QCEW quarter published in the last two years");
}

const titlesBody = await text(TITLES_URL);
if (!titlesBody) {
  throw new Error("BLS industry titles did not load");
}
// "NAICS 3345 Navigational, measuring ..." and "NAICS07 1111 ..." lose the prefix.
const allTitles = new Map(
  parseCsv(titlesBody).map((row) => [
    row["industry_code"]!,
    row["industry_title"]!.replace(/^(?:NAICS\d* )?[\d-]+ /u, ""),
  ]),
);

const { year, quarter } = await latestQuarter();
const titles: Record<string, string> = {};
const counties: IndustryEmployment["counties"] = [];
for (const county of WNY_COUNTY_FIPS) {
  const body = await text(qcewUrl(year, quarter, county.fips));
  if (!body) {
    throw new Error(`QCEW ${year}Q${quarter} missing for ${county.name}`);
  }
  const rows = parseCsv(body);
  const levels = (row: Record<string, string>) => ({
    establishments: Number(row["qtrly_estabs"]),
    employment: Number(row["month3_emplvl"]),
    avgWeeklyWage: Number(row["avg_wkly_wage"]),
  });
  const total = rows.find((row) => row["agglvl_code"] === COUNTY_TOTAL);
  const privateTotal = rows.find(
    (row) => row["agglvl_code"] === BY_OWNERSHIP && row["own_code"] === PRIVATE,
  );
  if (!total || !privateTotal) {
    throw new Error(`QCEW totals missing for ${county.name}`);
  }
  const government = rows.filter(
    (row) =>
      row["agglvl_code"] === BY_OWNERSHIP && GOVERNMENT.has(row["own_code"]!),
  );
  const industries: IndustryRow[] = [];
  for (const row of rows) {
    if (row["own_code"] !== PRIVATE || !NAICS_LEVELS.has(row["agglvl_code"]!)) {
      continue;
    }
    const code = row["industry_code"]!;
    const title = allTitles.get(code);
    if (!title) {
      throw new Error(`No BLS title for industry ${code}`);
    }
    titles[code] = title;
    const withheld = row["disclosure_code"] !== "";
    industries.push([
      code,
      Number(row["qtrly_estabs"]),
      withheld ? null : Number(row["month3_emplvl"]),
      withheld ? null : Number(row["avg_wkly_wage"]),
      withheld || row["oty_disclosure_code"] !== ""
        ? null
        : Number(row["oty_month3_emplvl_chg"]),
    ]);
  }
  counties.push({
    name: county.name,
    fips: county.fips,
    total: levels(total),
    private: levels(privateTotal),
    government: {
      establishments: government.reduce(
        (sum, row) => sum + Number(row["qtrly_estabs"]),
        0,
      ),
      employment: government.reduce(
        (sum, row) => sum + Number(row["month3_emplvl"]),
        0,
      ),
    },
    industries,
  });
}

const data = IndustryEmploymentSchema.parse({
  retrievedAt: new Date().toISOString(),
  period: `${year}-Q${quarter}`,
  referenceMonth: `${year}-${String(quarter * 3).padStart(2, "0")}`,
  titles,
  counties,
});
// One industry row a line keeps the file diffable without a line per number.
const body = JSON.stringify(
  {
    ...data,
    counties: data.counties.map((county) => ({
      ...county,
      industries: county.industries.map((row) => JSON.stringify(row)),
    })),
  },
  null,
  1,
).replace(
  /"(\[\\"[^\n]*\])"(,?)\n/gu,
  (_match, row: string, comma: string) =>
    `${JSON.parse(`"${row}"`) as string}${comma}\n`,
);
atomicWrite(OUTPUT, `${body}\n`);
const rowCount = counties.reduce((sum, c) => sum + c.industries.length, 0);
const withheldCount = counties.reduce(
  (sum, c) => sum + c.industries.filter((row) => row[2] === null).length,
  0,
);
console.log(
  `Wrote ${OUTPUT}: QCEW ${year}-Q${quarter}, ${rowCount} county industries, ${withheldCount} withheld`,
);
