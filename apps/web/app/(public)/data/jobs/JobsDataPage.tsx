import Link from "next/link";
import type { ReactNode } from "react";

import { DATA_LICENSE } from "./publicPage";
import { PublicRecordsSection } from "./PublicRecordsSection";
import { SourceQualityTable } from "./SourceQualityTable";

import { CITATION_KIT_PATH } from "@/citations/kit";
import { formatPay } from "@/jobs/listingTrust";
import { ONET_ATTRIBUTION } from "@/jobs/occupations";
import type { Sector } from "@/jobs/schema";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import { cn } from "@/lib/utils";
import type { PublicRecordCounts } from "@/publicRecords/counts";
import type { JobsAccuracyWeek } from "@/reports/jobsAccuracy";
import {
  DATA_JOBS_PATH,
  JOB_HISTORY_COLUMNS,
  JOB_HISTORY_CSV_PATH,
  LIVE_JOBS_COLUMNS,
  LIVE_JOBS_CSV_PATH,
  type OpenJobsSummary,
  type PreviewRow,
} from "@/reports/openJobsData";
import type { PublishedReport } from "@/reports/published";
import type { RegionalCoverage } from "@/reports/regionalCoverage";
import type { SourceScorecard } from "@/reports/sourceScorecard";
import { formatBuffaloDate } from "@/time/buffaloDate";

const SITE_URL = PUBLIC_SITE_URL;

const SECTOR_LABELS: Record<Sector, string> = {
  education: "Education",
  healthcare: "Healthcare",
  public_service: "Public service",
  arts_culture: "Arts and culture",
  nonprofit_community: "Nonprofit and community",
  finance_insurance: "Finance and insurance",
  professional_services: "Professional services",
  technology: "Technology",
  manufacturing: "Manufacturing",
  construction_trades: "Construction and trades",
  energy_utilities: "Energy and utilities",
  logistics_transportation: "Logistics and transportation",
  retail_hospitality_food: "Retail, hospitality, and food",
  media: "Media",
  training_apprenticeship: "Training and apprenticeships",
  multi_sector_board: "Multi-sector boards",
  unknown: "Not stated",
};

const SECTOR_LABEL_MAP = new Map<string, string>(Object.entries(SECTOR_LABELS));

function sectorLabel(sector: string): string {
  return SECTOR_LABEL_MAP.get(sector) ?? sector;
}

function number(value: number): string {
  return value.toLocaleString("en-US");
}

function percent(count: number, of: number): string {
  return of > 0 ? `${Math.round((count / of) * 100)}%` : "—";
}

const prose = "text-[15px] leading-7 text-[var(--bp-text-muted)]";
const strong = "font-medium text-[var(--bp-text)]";

function Heading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2
      id={id}
      className="scroll-mt-24 text-[20px] font-semibold tracking-[-0.02em] text-[var(--bp-text)]"
    >
      {children}
    </h2>
  );
}

const PREVIEW_COLUMNS = ["title", "employer", "city", "pay"] as const;

function Preview({
  rows,
  total,
}: {
  rows: readonly PreviewRow[];
  total: number;
}) {
  return (
    <section aria-labelledby="preview">
      <Heading id="preview">Today’s jobs</Heading>
      <p className="mt-1 text-[13px] text-[var(--bp-text-muted)]">
        {rows.length} of {number(total)} rows in jobs.csv: the newest job at
        each of the {rows.length} employers with the most listed
      </p>
      <p className="mt-3 text-[12px] text-[var(--bp-text-muted)] sm:hidden">
        Scroll the table sideways for every column.
      </p>
      <div
        className="mt-2 max-w-full overflow-x-auto rounded-xl border border-[var(--bp-border)] bg-[var(--bp-surface)] sm:mt-4"
        role="region"
        aria-label="Today’s jobs table"
      >
        <table className="w-full min-w-140 border-collapse text-[13px] leading-5">
          <caption className="sr-only">
            The newest jobs in the jobs file
          </caption>
          <thead>
            <tr className="border-b border-[var(--bp-border)] text-left font-mono text-[11px] text-[var(--bp-text-muted)]">
              {PREVIEW_COLUMNS.map((heading) => (
                <th key={heading} scope="col" className="px-3 py-2 font-normal">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr
                key={row.id ?? index}
                className="border-b border-[var(--bp-border-soft)] last:border-b-0"
              >
                <td className="min-w-[15rem] px-3 py-2 text-[var(--bp-text)]">
                  {row.title}
                </td>
                <td className="min-w-[10rem] px-3 py-2 text-[var(--bp-text)]">
                  {row.employer}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-[var(--bp-text-muted)]">
                  {row.place}
                </td>

                <td className="whitespace-nowrap px-3 py-2 tabular-nums text-[var(--bp-text)]">
                  {row.pay ? (
                    formatPay(row.pay)
                  ) : (
                    <span className="text-[var(--bp-text-muted)]">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ColumnTable({
  caption,
  columns,
}: {
  caption: string;
  columns: Readonly<Record<string, string>>;
}) {
  return (
    <table className="mt-3 w-full border-collapse text-[13px] leading-5">
      <caption className="sr-only">{caption}</caption>
      <tbody>
        {Object.entries(columns).map(([column, meaning]) => (
          <tr
            key={column}
            className="border-b border-[var(--bp-border-soft)] align-top"
          >
            <th
              scope="row"
              className="w-[40%] break-all py-1.5 pr-4 text-left font-mono text-[12.5px] font-normal text-[var(--bp-text)] sm:w-[34%]"
            >
              {column}
            </th>
            <td className="py-1.5 text-[var(--bp-text-muted)]">{meaning}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function DaysListedChart({
  rows,
}: {
  rows: OpenJobsSummary["daysListed"]["bySector"];
}) {
  const longest = Math.max(...rows.map((row) => row.days), 1);
  return (
    <figure>
      <figcaption className="text-[13px] text-[var(--bp-text-muted)]">
        Median days listed by sector, with closed postings counted. Sectors with
        fewer than ten are not shown.
      </figcaption>
      <table className="mt-3 w-full border-collapse text-[14px] leading-6">
        <caption className="sr-only">
          Median days listed by sector, with the closed postings each median is
          taken over
        </caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Sector</th>
            <th scope="col">Median days listed</th>
            <th scope="col">Closed postings</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.sector}>
              <th
                scope="row"
                className="w-[42%] py-1.5 pr-4 text-left font-normal text-[var(--bp-text)] sm:w-[34%]"
              >
                {sectorLabel(row.sector)}
              </th>
              <td className="py-1.5 pr-3">
                <div className="flex items-center gap-2">
                  <div
                    aria-hidden="true"
                    className="h-2 rounded-full bg-[var(--bp-signal-ink)]"
                    style={{ width: `${(row.days / longest) * 100}%` }}
                  />
                  <span className="shrink-0 tabular-nums text-[var(--bp-text)]">
                    {row.days}
                  </span>
                </div>
              </td>
              <td className="w-[4.5rem] py-1.5 text-right text-[12px] tabular-nums text-[var(--bp-text-muted)]">
                {number(row.postings)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function Findings({ summary }: { summary: OpenJobsSummary }) {
  const { live, daysListed, degree, workMode } = summary;
  const since = formatBuffaloDate(summary.history.since);
  const degreeStated = degree.required + degree.preferred + degree.notRequired;
  const degreeOptional = degree.preferred + degree.notRequired;
  const modeStated = workMode.onsite + workMode.hybrid + workMode.remote;
  const slowest = daysListed.bySector[0];
  const fastest = daysListed.bySector.at(-1);
  return (
    <section aria-labelledby="findings">
      <Heading id="findings">What the data shows</Heading>
      <div className={cn("mt-3 space-y-5", prose)}>
        <p>
          <span className={strong}>
            {percent(live.payPosted.count, live.payPosted.of)} of postings state
            the pay.
          </span>{" "}
          That is {number(live.payPosted.count)} of the{" "}
          {number(live.payPosted.of)} WNY jobs listed today. New York has
          required pay ranges in job ads since 2023.
        </p>
        {daysListed.all ? (
          <p>
            <span className={strong}>
              A posting stays up a median of {daysListed.all.days} days
            </span>{" "}
            from the day it appears on the employer’s site to the day it comes
            down, across {number(daysListed.all.postings)} postings closed since{" "}
            {since}.
            {slowest && fastest && slowest !== fastest
              ? ` ${sectorLabel(slowest.sector)} postings stay up longest, at ${slowest.days} days. ${sectorLabel(fastest.sector)} postings come down fastest, at ${fastest.days}.`
              : null}
          </p>
        ) : null}
        {daysListed.bySector.length > 1 ? (
          <DaysListedChart rows={daysListed.bySector} />
        ) : null}
        <p>
          <span className={strong}>
            {percent(degreeOptional, degreeStated)} of postings that mention a
            degree call it preferred or not required:
          </span>{" "}
          {number(degreeOptional)} of {number(degreeStated)}. Some of these are
          our model’s reading of the posting, marked classified in the files.
        </p>
        <p>
          <span className={strong}>
            {percent(workMode.remote, modeStated)} are fully remote.
          </span>{" "}
          Of {number(modeStated)} postings that state a work arrangement,{" "}
          {number(workMode.remote)} are remote and the rest are on-site or
          hybrid.
        </p>
      </div>
    </section>
  );
}

function Coverage({ coverage }: { coverage: RegionalCoverage }) {
  const { employers, postings, market } = coverage;
  return (
    <section aria-labelledby="coverage">
      <Heading id="coverage">How much of WNY hiring we read</Heading>
      <div className={cn("mt-3 space-y-5", prose)}>
        <p>
          <span className={strong}>
            We read {number(employers.read)} of the {number(employers.filed)}{" "}
            Western New York employers that filed a {employers.planYear} Form
            5500 for a plan with {employers.minimumParticipants}+ active
            participants.
          </span>{" "}
          {number(employers.readWithOpenPostings)} of them have open WNY
          postings today. {number(postings.atFiledEmployers)} of our{" "}
          {number(postings.wny)} open WNY postings are at a filed employer.
        </p>
        {market.postingsPerExpectedOpening === null ? null : (
          <p>
            <span className={strong}>
              Open WNY postings equal{" "}
              {Math.round(market.postingsPerExpectedOpening * 100)}% of the{" "}
              {number(market.expectedOpenings)} openings BLS data implies for
              the eight counties.
            </span>{" "}
            That is a measure of reach, not a share of hires.
          </p>
        )}
      </div>
      <ColumnTable
        caption="Filed employers we read, by plan size"
        columns={Object.fromEntries(
          employers.bands.map((band) => [
            `${band.label} participants`,
            `${number(band.read)} of ${number(band.employers)} read`,
          ]),
        )}
      />
      <h3 className={cn("mt-6", strong)}>Method</h3>
      <ul className={cn("mt-2 list-disc space-y-2 pl-5", prose)}>
        {coverage.method.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <h3 className={cn("mt-6", strong)}>Limits</h3>
      <ul className={cn("mt-2 list-disc space-y-2 pl-5", prose)}>
        {coverage.limits.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className={cn("mt-4", prose)}>
        Sources:{" "}
        {coverage.sources.map((source, index) => (
          <span key={source.url}>
            {index > 0 ? "; " : null}
            <a className="underline underline-offset-4" href={source.url}>
              {source.name}
            </a>{" "}
            ({source.period})
          </span>
        ))}
        .
      </p>
    </section>
  );
}

function Notes({
  summary,
  accuracy,
}: {
  summary: OpenJobsSummary;
  accuracy: JobsAccuracyWeek | null;
}) {
  return (
    <section aria-labelledby="notes">
      <Heading id="notes">Notes and limits</Heading>
      <ul className={cn("mt-3 list-disc space-y-3 pl-5", prose)}>
        <li>
          Each posting comes from the employer’s own hiring system (Workday,
          UKG, iCIMS and others), read every day. A posting leaves the data when
          the employer takes it down.
        </li>
        <li>
          These are the {number(summary.live.employers)} employers we read, not
          every employer in the region. Large employers are easier to read
          completely, so they weigh more here than in the regional market.
        </li>
        <li>
          Pay is included only when the hiring system or the posting text states
          it. We do not estimate pay.
        </li>
        <li>
          The files hold the facts of each posting and a link to it. Full
          descriptions stay on the employer’s site.
        </li>
        <li>
          Durations leave out postings that were already up the first time we
          read their source, because their start date is unknown.
        </li>
        <li>
          {accuracy && accuracy.status === "published"
            ? `Each week we compare a sample of postings with the employer’s site. In the latest check, ${accuracy.counts.exact} of ${accuracy.counts.verified} matched exactly. `
            : "Each week we compare a sample of postings with the employer’s site. "}
          <Link
            className="underline underline-offset-4"
            href="/methodology/jobs-and-events#accuracy"
          >
            Accuracy log
          </Link>
        </li>
        <li>Employers who ask to be left out are removed from every file.</li>
        <li>
          When we fix something already published, we date it in the{" "}
          <Link
            className="underline underline-offset-4"
            href="/methodology/jobs-and-events#corrections"
          >
            corrections log
          </Link>
          .
        </li>
      </ul>
      <p className={cn("mt-4", prose)}>
        Full rules:{" "}
        <Link
          className="underline underline-offset-4"
          href="/methodology/jobs-and-events"
        >
          methodology
        </Link>
        .
      </p>
      <p className="mt-4 text-[12px] leading-5 text-[var(--bp-text-muted)]">
        Occupation codes are O*NET-SOC. {ONET_ATTRIBUTION}
      </p>
    </section>
  );
}

function SidebarBlock({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="border-b border-[var(--bp-border)] py-5 first:pt-0 last:border-b-0 last:pb-0">
      <h2 className="text-[13px] font-medium text-[var(--bp-text)]">{title}</h2>
      {children}
    </div>
  );
}

function FileLink({
  href,
  name,
  detail,
}: {
  href: string;
  name: string;
  detail: string;
}) {
  return (
    <li>
      <a
        href={href}
        download
        className="group flex items-baseline justify-between gap-3 py-1.5"
      >
        <span className="font-mono text-[13px] text-[var(--bp-signal-ink)] underline-offset-4 group-hover:underline">
          {name}
        </span>
        <span className="text-[12px] tabular-nums text-[var(--bp-text-muted)]">
          {detail}
        </span>
      </a>
    </li>
  );
}

function Sidebar({
  summary,
  reports,
}: {
  summary: OpenJobsSummary;
  reports: readonly PublishedReport[];
}) {
  const asOf = formatBuffaloDate(summary.asOf);
  return (
    <aside
      aria-label="Download, license, and citation"
      className="rounded-2xl border border-[var(--bp-border)] bg-[var(--bp-surface)] p-5"
    >
      <SidebarBlock title="Download">
        <ul className="mt-2">
          <FileLink
            href={LIVE_JOBS_CSV_PATH}
            name="jobs.csv"
            detail={`${number(summary.live.jobs)} rows`}
          />
          <FileLink
            href={JOB_HISTORY_CSV_PATH}
            name="history.csv"
            detail={`${number(summary.history.rows)} rows`}
          />
        </ul>
        <p className="mt-2 text-[12px] leading-5 text-[var(--bp-text-muted)]">
          Both rebuilt daily. Last update {asOf}.
        </p>
      </SidebarBlock>
      <SidebarBlock title="API">
        <pre className="mt-2 overflow-x-auto rounded-lg bg-[var(--bp-field-secondary)] px-3 py-2 font-mono text-[11.5px] leading-5 text-[var(--bp-text)]">
          {`curl ${SITE_URL}/api/jobs`}
        </pre>
        <p className="mt-2 text-[12px] leading-5 text-[var(--bp-text-muted)]">
          JSON, no key. Filter by sector, workMode, seniority, occupation,
          skill, or q.{" "}
          {/* A static file, not a page: a plain link, so nothing prefetches it. */}
          <a className="underline underline-offset-4" href="/schemas/job.json">
            Schema
          </a>{" "}
          ·{" "}
          <Link className="underline underline-offset-4" href="/chatgpt">
            Use in ChatGPT or Claude
          </Link>
        </p>
      </SidebarBlock>
      <SidebarBlock title="License">
        <p className="mt-2 text-[13px] leading-5 text-[var(--bp-text-muted)]">
          <a
            className="underline underline-offset-4"
            href={DATA_LICENSE.url}
            rel="license"
          >
            {DATA_LICENSE.short}
          </a>
          . Free to use and share with credit.
        </p>
      </SidebarBlock>
      <SidebarBlock title="Cite">
        <p className="mt-2 select-all text-[12px] leading-5 text-[var(--bp-text-muted)]">
          Buffalo Projects. Buffalo Jobs Data. {SITE_URL}
          {DATA_JOBS_PATH}. Retrieved {asOf}.
        </p>
        <p className="mt-2 text-[12px] leading-5 text-[var(--bp-text-muted)]">
          <Link
            className="underline underline-offset-4"
            href={CITATION_KIT_PATH}
          >
            A paragraph and sources for any occupation
          </Link>
        </p>
      </SidebarBlock>
      {reports.length > 0 ? (
        <SidebarBlock title="Monthly reports">
          <ul className="mt-2 space-y-2 text-[13px] leading-5">
            {reports.map((report) => (
              <li key={report.path}>
                <Link
                  className="text-[var(--bp-text)] underline-offset-4 hover:underline"
                  href={report.path}
                >
                  {report.title}
                </Link>{" "}
                <a
                  className="font-mono text-[11.5px] text-[var(--bp-signal-ink)] underline-offset-4 hover:underline"
                  href={report.csvPath}
                  download
                >
                  csv
                </a>
              </li>
            ))}
          </ul>
        </SidebarBlock>
      ) : null}
    </aside>
  );
}

export function JobsDataPage({
  summary,
  preview,
  reports,
  accuracy,
  scorecard,
  coverage,
  publicRecords = null,
}: {
  summary: OpenJobsSummary;
  preview: readonly PreviewRow[];
  reports: readonly PublishedReport[];
  accuracy: JobsAccuracyWeek | null;
  scorecard: SourceScorecard;
  coverage: RegionalCoverage;
  publicRecords?: PublicRecordCounts | null;
}) {
  const { live, history } = summary;
  return (
    <article className="bp-system mx-auto w-full max-w-280 px-5 pb-20 pt-14 sm:px-8 sm:pt-20">
      <header className="max-w-[44rem]">
        <h1 className="text-[34px] font-semibold leading-[1.1] tracking-[-0.035em] text-[var(--bp-text)] sm:text-[42px]">
          Buffalo Jobs Data
        </h1>
        <p className="mt-4 text-[17px] leading-7 text-[var(--bp-text-muted)]">
          Job postings from {number(live.employers)} employers’ career sites in
          Buffalo and Western New York, read every day since{" "}
          {formatBuffaloDate(history.since)}. Free to download and reuse.
        </p>
        <p className="mt-3 text-[13px] text-[var(--bp-text-muted)]">
          Updated{" "}
          <time dateTime={summary.asOf}>{formatBuffaloDate(summary.asOf)}</time>{" "}
          · {live.healthySources} of {live.sources} career sites read on the
          last run · {number(history.postings)} WNY postings so far
        </p>
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-12">
        <div className="lg:col-start-2 lg:row-start-1 lg:self-start lg:sticky lg:top-24">
          <Sidebar summary={summary} reports={reports} />
        </div>
        <div className="min-w-0 space-y-14 lg:col-start-1 lg:row-start-1">
          <Preview rows={preview} total={live.jobs} />
          <Findings summary={summary} />
          <section aria-labelledby="columns">
            <Heading id="columns">Columns</Heading>
            <p className="mt-1 text-[13px] text-[var(--bp-text-muted)]">
              jobs.csv has one row per job listed today.
            </p>
            <ColumnTable
              caption="jobs.csv columns"
              columns={LIVE_JOBS_COLUMNS}
            />
            <p className="mt-8 text-[13px] text-[var(--bp-text-muted)]">
              history.csv has one row each time a posting was listed. It has
              employer, title, sector, work_mode, seniority, degree, and the pay
              columns as above, plus these.
            </p>
            <ColumnTable
              caption="history.csv columns"
              columns={JOB_HISTORY_COLUMNS}
            />
          </section>
          <Coverage coverage={coverage} />
          <SourceQualityTable scorecard={scorecard} />
          {publicRecords ? (
            <PublicRecordsSection counts={publicRecords} />
          ) : null}
          <Notes summary={summary} accuracy={accuracy} />
        </div>
      </div>
    </article>
  );
}
