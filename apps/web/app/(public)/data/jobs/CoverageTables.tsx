import type { ReactNode } from "react";

import { DataSource, DataTable } from "./DataSection";

import { Link } from "@/components/common/Link";
import { cn } from "@/lib/utils";
import { COVERAGE_CSV_PATH } from "@/reports/coverageCsv";
import type { FrameReport, FrameTally } from "@/reports/employerFrame";
import type { RegionalCoverage } from "@/reports/regionalCoverage";
import { formatBuffaloDate } from "@/time/buffaloDate";

const number = (value: number) => value.toLocaleString("en-US");
const share = (value: number | null) =>
  value === null ? "—" : `${Math.round(value * 100)}%`;

const head = "px-3 py-2.5 font-normal";
const cell = "px-3 py-2.5 text-right tabular-nums";
const underline = "underline underline-offset-4";
const strong = "font-medium text-ink";

function Table({
  caption,
  first,
  columns,
  rows,
}: {
  caption: string;
  first: string;
  columns: readonly string[];
  rows: readonly { label: string; values: readonly ReactNode[] }[];
}) {
  return (
    <DataTable label={caption}>
      <table className="w-full min-w-140 border-collapse text-control leading-body">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line text-left font-sans text-micro text-ink-2">
            <th scope="col" className={head}>
              {first}
            </th>
            {columns.map((column) => (
              <th key={column} scope="col" className={cn(head, "text-right")}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, values }) => (
            <tr key={label} className="border-b border-line last:border-b-0">
              <th
                scope="row"
                className="px-3 py-2.5 text-left font-normal text-ink"
              >
                {label}
              </th>
              {values.map((value, index) => (
                <td
                  key={columns[index]}
                  className={cn(cell, index === 0 ? "text-ink" : "text-ink-2")}
                >
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </DataTable>
  );
}

const COLUMNS = [
  "Open jobs listed",
  "Openings expected",
  "Share",
  "Employers read",
  "Post online",
];

function placeRow(
  label: string,
  row: {
    postings: number;
    expectedOpenings: number | null;
    coverage: number | null;
  },
  employers: FrameTally | undefined,
) {
  return {
    label,
    values: [
      number(row.postings),
      row.expectedOpenings === null ? "—" : number(row.expectedOpenings),
      share(row.coverage),
      employers ? number(employers.read) : "—",
      employers ? number(employers.postOnline) : "—",
    ],
  };
}

/** How much we list in each county and industry, and who we can't read. */
export function CoverageTables({
  coverage,
  frame,
}: {
  coverage: RegionalCoverage;
  frame: FrameReport;
}) {
  const { estimate, total } = frame;
  return (
    <>
      <h3 className="mt-10 text-read font-medium text-ink">By county</h3>
      <Table
        caption="Open jobs listed against openings expected, by county"
        first="County"
        columns={COLUMNS}
        rows={coverage.counties.map((row) =>
          placeRow(
            row.county,
            row,
            frame.counties.find(({ county }) => county === row.county),
          ),
        )}
      />
      <h3 className="mt-10 text-read font-medium text-ink">By industry</h3>
      <Table
        caption="Open jobs listed against openings expected, by industry"
        first="Industry"
        columns={COLUMNS}
        rows={coverage.industries.map((row) =>
          placeRow(
            row.label,
            row,
            frame.industries.find(({ id }) => id === row.id),
          ),
        )}
      />
      <DataSource>
        Expected openings are an estimate from BLS data; the method is below.{" "}
        {coverage.countyNotStated > 0
          ? `${number(coverage.countyNotStated)} open jobs name no town and are in no county. `
          : null}
        An employer in two counties counts in both. Every industry in every
        county is in{" "}
        <a className={underline} href={COVERAGE_CSV_PATH} download>
          coverage.csv
        </a>
        .
      </DataSource>

      <h3 className="mt-10 text-read font-medium text-ink">
        Employers we don’t read
      </h3>
      <p className="mt-2 text-read text-ink-2">
        {estimate ? (
          <>
            <span className={strong}>
              We estimate {number(estimate.estimated)} employers in Western New
              York have people on payroll.
            </span>{" "}
            The open lists we join hold about {share(estimate.share)} of them,
            judged by how often one list repeats another.{" "}
          </>
        ) : null}
        We looked at the {number(total.withWebsite)} with a website.{" "}
        {number(total.postOnline)} post jobs online, and we read{" "}
        {number(total.read)} of those.
      </p>
      <Table
        caption="Why we don’t read the rest"
        first="Why not"
        columns={["Employers"]}
        rows={frame.unread.map(({ label, employers }) => ({
          label,
          values: [number(employers)],
        }))}
      />
      <DataSource>
        Lists joined {formatBuffaloDate(frame.builtAt)}, self-employed people
        included:{" "}
        {frame.lists.map((list, index) => (
          <span key={list.url}>
            {index > 0 ? "; " : null}
            <a className={underline} href={list.url}>
              {list.name}
            </a>{" "}
            ({list.period})
          </span>
        ))}
        . Hiring and not here?{" "}
        <Link className={underline} href="/employers">
          Post a job
        </Link>
        , free.
      </DataSource>
    </>
  );
}
