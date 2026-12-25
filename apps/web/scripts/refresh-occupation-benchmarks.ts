#!/usr/bin/env tsx
/**
 * Refreshes what New York State publishes about each occupation in Western
 * New York, the public half of every citation:
 *
 *   pnpm jobs:occupations
 *
 * Employment and wages are the NYS Department of Labor's Occupational
 * Employment and Wage Statistics for its Western New York region. The outlook
 * is the department's long-term occupational projections for the same region.
 * Both come from data.ny.gov without a key. Writes
 * src/data/occupation-benchmarks.json.
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { atomicJsonWrite } from "./atomic-write";

import {
  OCCUPATION_PROJECTIONS_DATASET,
  OCCUPATION_WAGES_DATASET,
  OccupationBenchmarksSchema,
  SOC_CODE,
  type OccupationBenchmark,
  type OccupationBenchmarks,
} from "../src/reports/occupationBenchmarks";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT = join(appRoot, "src", "data", "occupation-benchmarks.json");
const HOST = "https://data.ny.gov";

async function fetched(url: string): Promise<Response> {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`);
  }
  return response;
}

type Row = Record<string, string | undefined>;

async function rows(dataset: string, where: string): Promise<Row[]> {
  const query = new URLSearchParams({ $where: where, $limit: "5000" });
  const body: Row[] | null = await (
    await fetched(`${HOST}/resource/${dataset}.json?${query}`)
  ).json();
  if (!Array.isArray(body) || body.length === 0) {
    throw new Error(`${dataset} returned no rows for ${where}`);
  }
  return body;
}

interface DatasetNotes {
  updatedAt: string;
  period: string | null;
}

async function notes(dataset: string): Promise<DatasetNotes> {
  const view: {
    rowsUpdatedAt?: number;
    metadata?: {
      custom_fields?: Record<string, Record<string, string> | undefined>;
    };
  } = await (await fetched(`${HOST}/api/views/${dataset}.json`)).json();
  if (!view.rowsUpdatedAt) {
    throw new Error(`${dataset} has no update time`);
  }
  return {
    updatedAt: new Date(view.rowsUpdatedAt * 1000).toISOString(),
    period:
      view.metadata?.custom_fields?.["Dataset Summary"]?.["Time Period"] ??
      null,
  };
}

/** A published figure, or null where the state left it blank. */
function figure(value: string | undefined): number | null {
  const parsed = Number(value);
  return value !== undefined && Number.isFinite(parsed) && parsed > 0
    ? Math.round(parsed)
    : null;
}

const [wageRows, projectionRows, wageNotes, projectionNotes] =
  await Promise.all([
    rows(
      OCCUPATION_WAGES_DATASET.id,
      `area_name='${OCCUPATION_WAGES_DATASET.area}'`,
    ),
    rows(
      OCCUPATION_PROJECTIONS_DATASET.id,
      `area='${OCCUPATION_PROJECTIONS_DATASET.area}'`,
    ),
    notes(OCCUPATION_WAGES_DATASET.id),
    notes(OCCUPATION_PROJECTIONS_DATASET.id),
  ]);

if (!wageNotes.period) {
  throw new Error("The wage dataset no longer states its time period");
}
const periods = new Set(projectionRows.map((row) => row["period"]));
if (periods.size !== 1) {
  throw new Error(`Expected one projection period, found ${periods.size}`);
}
const years = /^(\d{4}) - (\d{4})$/u.exec([...periods][0] ?? "");
if (!years) {
  throw new Error(`Unreadable projection period: ${[...periods][0]}`);
}

/**
 * Occupations only: group summary lines end in "00". The state reports a few
 * occupations combined under a code ending in one "0" (31-1120, home health
 * and personal care aides), and those stay.
 */
function detailed(code: string | undefined): code is string {
  return code !== undefined && SOC_CODE.test(code) && !code.endsWith("00");
}

const projections = new Map(
  projectionRows.flatMap((row) => {
    const base = figure(row["baseyear"]);
    const projected = figure(row["projyear"]);
    const annualOpenings = figure(row["aopent"]);
    const changePercent = Number(row["percent"]);
    return detailed(row["soc"]) &&
      base !== null &&
      projected !== null &&
      annualOpenings !== null &&
      Number.isFinite(changePercent)
      ? [
          [
            row["soc"],
            { base, projected, changePercent, annualOpenings },
          ] as const,
        ]
      : [];
  }),
);

const occupations: Record<string, OccupationBenchmark> = {};
for (const row of wageRows) {
  const code = row["standard_occupational_code"];
  if (!detailed(code) || !row["occupational_title"]) {
    continue;
  }
  occupations[code] = {
    title: row["occupational_title"].trim(),
    employment: figure(row["employment"]),
    medianWage: figure(row["median"]),
    entryWage: figure(row["entry_wage"]),
    experiencedWage: figure(row["experienced_wage"]),
    projection: projections.get(code) ?? null,
  };
}

const benchmarks: OccupationBenchmarks = OccupationBenchmarksSchema.parse({
  retrievedAt: new Date().toISOString(),
  wages: {
    source:
      "New York State Department of Labor, Occupational Employment and Wage Statistics",
    period: wageNotes.period.replace(/\s+/gu, " "),
    updatedAt: wageNotes.updatedAt,
  },
  projections: {
    source:
      "New York State Department of Labor, Long-Term Occupational Projections",
    baseYear: Number(years[1]),
    projectedYear: Number(years[2]),
    updatedAt: projectionNotes.updatedAt,
  },
  occupations,
});
atomicJsonWrite(OUTPUT, benchmarks);
const coded = Object.values(occupations);
console.log(
  `Wrote ${OUTPUT}: ${coded.length} occupations, ${coded.filter((entry) => entry.projection).length} with a projection, wages ${benchmarks.wages.period}`,
);
