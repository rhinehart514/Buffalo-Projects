#!/usr/bin/env tsx
/**
 * Vendors the O*NET-SOC 2019 occupations and their job titles from the
 * O*NET 31.0 Database (CC BY 4.0) into src/jobs/onetOccupations.json.
 *
 *   pnpm jobs:onet
 *
 * Kept per occupation: code, title, the first sentence of its description,
 * and every title from Job Titles and Sample of Reported Titles (plus short
 * titles), deduplicated case-insensitively. Every other column is dropped.
 */
import { join } from "node:path";

import { parse } from "csv-parse/sync";

import {
  ONET_ATTRIBUTION,
  ONET_LICENSE_URL,
  ONET_RELEASE,
  ONET_SOC_CODE,
  ONET_SOURCE_URL,
} from "../src/jobs/occupations";

import { atomicWrite } from "./atomic-write";

const CSV_BASE = "https://www.onetcenter.org/dl_files/database/db_31_0_csv";
const OUTPUT = join(process.cwd(), "src", "jobs", "onetOccupations.json");
const MAX_SUMMARY_CHARS = 200;

async function rows(file: string): Promise<Record<string, string>[]> {
  const response = await fetch(`${CSV_BASE}/${file}`);
  if (!response.ok) {
    throw new Error(`${file}: HTTP ${response.status}`);
  }
  return parse(await response.text(), { columns: true, bom: true });
}

function column(row: Record<string, string>, name: string): string {
  const value = row[name];
  if (value === undefined) {
    throw new Error(`missing column ${name}`);
  }
  return value.trim();
}

/** The first sentence, cut at a word boundary. */
function summary(description: string): string {
  const sentence = /^.*?[a-z)]\.(?=\s|$)/.exec(description)?.[0] ?? description;
  if (sentence.length <= MAX_SUMMARY_CHARS) {
    return sentence;
  }
  const cut = sentence.slice(0, MAX_SUMMARY_CHARS);
  return `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}

const [occupations, jobTitles, reportedTitles] = await Promise.all([
  rows("occupation_data.csv"),
  rows("job_titles.csv"),
  rows("sample_of_reported_titles.csv"),
]);

const titlesByCode = new Map<string, Map<string, string>>();
function addTitle(code: string, title: string) {
  if (!title) {
    return;
  }
  const titles = titlesByCode.get(code) ?? new Map<string, string>();
  titlesByCode.set(code, titles);
  const key = title.toLowerCase();
  if (!titles.has(key)) {
    titles.set(key, title);
  }
}
for (const row of jobTitles) {
  addTitle(column(row, "O*NET-SOC Code"), column(row, "Job Title"));
  addTitle(column(row, "O*NET-SOC Code"), column(row, "Short Title"));
}
for (const row of reportedTitles) {
  addTitle(column(row, "O*NET-SOC Code"), column(row, "Reported Job Title"));
}

const records = occupations.map((row) => {
  const code = column(row, "O*NET-SOC Code");
  if (!ONET_SOC_CODE.test(code)) {
    throw new Error(`unexpected O*NET-SOC code ${code}`);
  }
  const title = column(row, "Title");
  const titles = [...(titlesByCode.get(code)?.values() ?? [])]
    .filter((alternate) => alternate.toLowerCase() !== title.toLowerCase())
    .sort((a, b) => a.localeCompare(b));
  return {
    code,
    title,
    summary: summary(column(row, "Description")),
    titles,
  };
});

const header = {
  release: ONET_RELEASE,
  taxonomy: "O*NET-SOC 2019",
  source: ONET_SOURCE_URL,
  files: [
    "occupation_data.csv",
    "job_titles.csv",
    "sample_of_reported_titles.csv",
  ].map((file) => `${CSV_BASE}/${file}`),
  license: ONET_LICENSE_URL,
  attribution: ONET_ATTRIBUTION,
  changes:
    "Trimmed to each occupation's code, title, first description sentence (cut to 200 characters), and job titles from Job Titles and Sample of Reported Titles, deduplicated case-insensitively.",
};
// One occupation per line keeps a release update reviewable.
const body = records.map((record) => JSON.stringify(record)).join(",\n");
const json = JSON.stringify(header, null, 2).replace(
  /\n}$/,
  `,\n  "occupations": [\n${body}\n]\n}\n`,
);
atomicWrite(OUTPUT, json);
console.log(
  `${records.length} occupations, ${records.reduce((n, r) => n + r.titles.length, 0)} titles -> ${OUTPUT}`,
);
