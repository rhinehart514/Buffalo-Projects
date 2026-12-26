import type { ReactNode } from "react";

import { CoverageTables } from "./CoverageTables";
import { DataSection, DataSource, DataTable } from "./DataSection";
import { DATA_LICENSE } from "./publicPage";
import { PublicRecordsSection } from "./PublicRecordsSection";
import { SourceQualityTable } from "./SourceQualityTable";

import { CITATION_KIT_PATH } from "@/citations/kit";
import { Link } from "@/components/common/Link";
import { DetailHead, DetailPage } from "@/components/patterns/Detail";
import { formatPay } from "@/jobs/listingTrust";
import { ONET_ATTRIBUTION } from "@/jobs/occupations";
import type { Sector } from "@/jobs/schema";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { cn } from "@/lib/utils";
import type { PublicRecordCounts } from "@/publicRecords/counts";
import type { FrameReport } from "@/reports/employerFrame";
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

const prose = "text-read text-ink-2";
const strong = "font-medium text-ink";
const underline = "underline underline-offset-4";
const headCell = "px-3 py-2.5 font-normal";

/**
 * The page's lead: today's headline figures, each with what it counts, in
 * Cal Sans so the numbers are what a reader sees first.
 */
function Figures({ summary }: { summary: OpenJobsSummary }) {
  const { live, daysListed } = summary;
  const figures: { label: string; value: string; note: string }[] = [
    {
      label: "Jobs listed today",
      value: number(live.jobs),
      // Say the split, so the WNY figures below read as part of this one.
      note:
        live.jobs > live.wnyJobs
          ? `${number(live.wnyJobs)} in WNY, ${number(live.jobs - live.wnyJobs)} remote at WNY companies`
          : "Rows in jobs.csv",
    },
    {
      label: "Employers",
      value: number(live.employers),
      note: `${live.healthySources} of ${live.sources} career sites read on the last run`,
    },
    {
      label: "WNY jobs that state the pay",
      value: percent(live.payPosted.count, live.payPosted.of),
      // /jobs counts its share over every job, so say which ones aren't here.
      note: `${number(live.payPosted.count)} of ${number(live.payPosted.of)}${live.jobs > live.wnyJobs ? ". The share on Jobs includes the remote ones" : ""}`,
    },
  ];
  if (daysListed.all) {
    figures.push({
      label: "Median days listed",
      value: number(daysListed.all.days),
      note: `Over ${number(daysListed.all.postings)} closed postings`,
    });
  }
  return (
    <section aria-label="Today’s figures">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
        {figures.map((figure) => (
          <div key={figure.label} className="flex min-w-0 flex-col gap-1">
            <dt className="text-control font-medium text-ink">
              {figure.label}
            </dt>
            <dd className="order-first font-display text-number leading-tight text-ink">
              {figure.value}
            </dd>
            <dd className="text-meta leading-ui text-ink-2">{figure.note}</dd>
          </div>
        ))}
      </dl>
    </section>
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
    <DataSection
      id="preview"
      title="Today’s jobs"
      note={`${rows.length} of ${number(total)} rows in jobs.csv: the newest job at each of the ${rows.length} employers with the most listed.`}
    >
      <DataTable label="Today’s jobs table">
        <table className="w-full min-w-140 border-collapse text-control leading-body">
          <caption className="sr-only">
            The newest jobs in the jobs file
          </caption>
          <thead>
            <tr className="border-b border-line text-left font-sans text-micro text-ink-2">
              {PREVIEW_COLUMNS.map((heading) => (
                <th
                  key={heading}
                  scope="col"
                  className={cn(headCell, heading === "pay" && "text-right")}
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr
                key={row.id ?? index}
                className="border-b border-line align-top last:border-b-0"
              >
                <td className="min-w-60 px-3 py-2.5 text-ink">{row.title}</td>
                <td className="min-w-40 px-3 py-2.5 text-ink">
                  {row.employer}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-ink-2">
                  {row.place}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-ink">
                  {row.pay ? (
                    formatPay(row.pay)
                  ) : (
                    <span className="text-ink-2">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataTable>
      <DataSource>
        Pay only where the employer states it; a dash means it doesn’t. The full
        list is{" "}
        <a className={underline} href={LIVE_JOBS_CSV_PATH} download>
          jobs.csv
        </a>
        .
      </DataSource>
    </DataSection>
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
    <table className="mt-3 w-full border-collapse text-control leading-body">
      <caption className="sr-only">{caption}</caption>
      <tbody>
        {Object.entries(columns).map(([column, meaning]) => (
          <tr
            key={column}
            className="border-b border-line align-top last:border-b-0"
          >
            <th
              scope="row"
              className="w-2/5 break-all py-2 pr-4 text-left font-sans text-meta font-medium text-ink sm:w-1/3"
            >
              {column}
            </th>
            <td className="py-2 text-ink-2">{meaning}</td>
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
    <figure className="rounded-card border border-transparent bg-card p-5 shadow-card">
      <figcaption className="text-control font-medium text-ink">
        Median days listed, by sector
      </figcaption>
      <table className="mt-4 w-full border-collapse text-control leading-body">
        <caption className="sr-only">
          Median days listed by sector, with the closed postings each median is
          taken over
        </caption>
        <thead>
          <tr className="text-left font-sans text-micro text-ink-2">
            <th scope="col" className="pb-2 pr-4 font-normal">
              Sector
            </th>
            <th scope="col" className="pb-2 pr-3 font-normal">
              Median days
            </th>
            <th scope="col" className="pb-2 text-right font-normal">
              Closed
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.sector}>
              <th
                scope="row"
                className="w-2/5 py-1.5 pr-4 text-left font-normal text-ink sm:w-1/3"
              >
                {sectorLabel(row.sector)}
              </th>
              <td className="py-1.5 pr-3">
                <div className="flex items-center gap-2">
                  <div
                    aria-hidden="true"
                    className="h-2 rounded-full bg-link"
                    style={{ width: `${(row.days / longest) * 100}%` }}
                  />
                  <span className="shrink-0 tabular-nums text-ink">
                    {row.days}
                  </span>
                </div>
              </td>
              <td className="w-16 py-1.5 text-right tabular-nums text-ink-2">
                {number(row.postings)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <DataSource>
        From history.csv, with closed postings counted. Sectors with fewer than
        ten are not shown.
      </DataSource>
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
    <DataSection id="findings" title="What the data shows">
      <div className={cn("mt-4 space-y-5", prose)}>
        <p>
          <span className={strong}>
            {percent(live.payPosted.count, live.payPosted.of)} of WNY postings
            state the pay.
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
    </DataSection>
  );
}

function Coverage({
  coverage,
  frame,
}: {
  coverage: RegionalCoverage;
  frame: FrameReport;
}) {
  const { employers, postings, market } = coverage;
  return (
    <DataSection id="coverage" title="How much of WNY hiring we read">
      <div className={cn("mt-4 space-y-5", prose)}>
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
      <CoverageTables coverage={coverage} frame={frame} />
      <h3 className="mt-10 text-read font-medium text-ink">By size</h3>
      <DataTable label="Filed employers we read, by plan size">
        <table className="w-full border-collapse text-control leading-body">
          <caption className="sr-only">
            Filed employers we read, by plan size
          </caption>
          <thead>
            <tr className="border-b border-line text-left font-sans text-micro text-ink-2">
              <th scope="col" className={headCell}>
                Plan size
              </th>
              <th scope="col" className={cn(headCell, "text-right")}>
                Read
              </th>
              <th scope="col" className={cn(headCell, "text-right")}>
                Filed
              </th>
            </tr>
          </thead>
          <tbody>
            {employers.bands.map((band) => (
              <tr
                key={band.label}
                className="border-b border-line last:border-b-0"
              >
                <th
                  scope="row"
                  className="px-3 py-2.5 text-left font-normal text-ink"
                >
                  {band.label} participants
                </th>
                <td className="px-3 py-2.5 text-right tabular-nums text-ink">
                  {number(band.read)}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-ink-2">
                  {number(band.employers)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataTable>
      <DataSource>
        Sources:{" "}
        {coverage.sources.map((source, index) => (
          <span key={source.url}>
            {index > 0 ? "; " : null}
            <a className={underline} href={source.url}>
              {source.name}
            </a>{" "}
            ({source.period})
          </span>
        ))}
        .
      </DataSource>
      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <div>
          <h3 className="text-read font-medium text-ink">Method</h3>
          <ul className={cn("mt-2 list-disc space-y-2 pl-5", prose)}>
            {coverage.method.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-read font-medium text-ink">Limits</h3>
          <ul className={cn("mt-2 list-disc space-y-2 pl-5", prose)}>
            {coverage.limits.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      </div>
    </DataSection>
  );
}

function Columns() {
  return (
    <DataSection
      id="columns"
      title="Columns"
      note="jobs.csv has one row per job listed today."
    >
      <ColumnTable caption="jobs.csv columns" columns={LIVE_JOBS_COLUMNS} />
      <p className="mt-8 text-read text-ink-2">
        history.csv has one row each time a posting was listed. It has employer,
        title, sector, work_mode, seniority, degree, and the pay columns as
        above, plus these.
      </p>
      <ColumnTable
        caption="history.csv columns"
        columns={JOB_HISTORY_COLUMNS}
      />
    </DataSection>
  );
}

function Reports({ reports }: { reports: readonly PublishedReport[] }) {
  if (reports.length === 0) {
    return null;
  }
  return (
    <DataSection id="reports" title="Monthly reports">
      <ul className="mt-3">
        {reports.map((report) => (
          <li
            key={report.path}
            className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-line py-1.5 last:border-b-0"
          >
            {/* Each link carries its own padding, so two wrapped lines on a
                phone stay 24px tap targets; the row's height is unchanged. */}
            <Link
              className="inline-block py-1 text-body font-medium text-ink underline-offset-4 hover:underline"
              href={report.path}
            >
              {report.title}
            </Link>
            <span className="flex items-baseline gap-4 text-meta text-ink-2">
              <time dateTime={report.publishedOn}>
                {formatBuffaloDate(report.publishedOn)}
              </time>
              <a
                className="-mx-1 inline-block px-1 py-1 font-sans text-control text-link underline-offset-4 hover:underline"
                href={report.csvPath}
                download
              >
                csv
              </a>
            </span>
          </li>
        ))}
      </ul>
    </DataSection>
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
    <DataSection id="notes" title="Notes and limits">
      <ul className={cn("mt-4 list-disc space-y-3 pl-5", prose)}>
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
            className={underline}
            href="/methodology/jobs-and-events#accuracy"
          >
            Accuracy log
          </Link>
        </li>
        <li>Employers who ask to be left out are removed from every file.</li>
        <li>
          When we fix something already published, we date it in the{" "}
          <Link
            className={underline}
            href="/methodology/jobs-and-events#corrections"
          >
            corrections log
          </Link>
          .
        </li>
      </ul>
      <p className={cn("mt-4", prose)}>
        Full rules:{" "}
        <Link className={underline} href="/methodology/jobs-and-events">
          methodology
        </Link>
        .
      </p>
      <DataSource>
        Occupation codes are O*NET-SOC. {ONET_ATTRIBUTION}
      </DataSource>
    </DataSection>
  );
}

function AccessBlock({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <h2 className="text-control font-medium text-ink">{title}</h2>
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
    <li className="border-b border-line last:border-b-0">
      <a
        href={href}
        download
        className="group flex min-h-10 items-center justify-between gap-3"
      >
        <span className="font-sans text-control font-medium text-link underline-offset-4 group-hover:underline">
          {name}
        </span>
        <span className="text-meta tabular-nums text-ink-2">{detail}</span>
      </a>
    </li>
  );
}

/**
 * How to take the data: the files, the API, the license and the citation, on
 * one card under the figures.
 */
function Access({ summary }: { summary: OpenJobsSummary }) {
  const asOf = formatBuffaloDate(summary.asOf);
  return (
    <aside
      aria-label="Download, license, and citation"
      className="grid gap-x-10 gap-y-6 rounded-card border border-transparent bg-card p-5 shadow-card md:grid-cols-2"
    >
      <AccessBlock title="Download">
        <ul className="mt-1">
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
        <p className="mt-2 text-meta leading-body text-ink-2">
          Both rebuilt daily. Last update {asOf}.
        </p>
      </AccessBlock>
      <AccessBlock title="API">
        <pre className="mt-2 overflow-x-auto rounded-well bg-well px-3 py-2 font-sans text-control leading-body text-ink">
          {`curl ${SITE_URL}/api/jobs`}
        </pre>
        <p className="mt-2 text-meta leading-body text-ink-2">
          JSON, no key. Filter by sector, workMode, seniority, occupation,
          skill, or q.{" "}
          {/* A static file, not a page: a plain link, so nothing prefetches it. */}
          <a className={underline} href="/schemas/job.json">
            Schema
          </a>{" "}
          ·{" "}
          <Link className={underline} href="/developers#chatgpt">
            Use in ChatGPT or Claude
          </Link>
        </p>
      </AccessBlock>
      <AccessBlock title="License">
        <p className="mt-2 text-control leading-body text-ink-2">
          <a className={underline} href={DATA_LICENSE.url} rel="license">
            {DATA_LICENSE.short}
          </a>
          . Free to use and share with credit.
        </p>
      </AccessBlock>
      <AccessBlock title="Cite">
        <p className="mt-2 select-all text-meta leading-body text-ink-2">
          Buffalo Projects. Buffalo Jobs Data. {SITE_URL}
          {DATA_JOBS_PATH}. Retrieved {asOf}.
        </p>
        <p className="mt-2 text-meta leading-body text-ink-2">
          <Link className={underline} href={CITATION_KIT_PATH}>
            A paragraph and sources for any occupation
          </Link>
        </p>
      </AccessBlock>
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
  frame,
  publicRecords = null,
}: {
  summary: OpenJobsSummary;
  preview: readonly PreviewRow[];
  reports: readonly PublishedReport[];
  accuracy: JobsAccuracyWeek | null;
  scorecard: SourceScorecard;
  coverage: RegionalCoverage;
  frame: FrameReport;
  publicRecords?: PublicRecordCounts | null;
}) {
  const { live, history } = summary;
  return (
    <DetailPage
      trail={[
        { label: "Buffalo Projects", href: "/" },
        { label: "Buffalo Jobs Data" },
      ]}
    >
      <article>
        <DetailHead
          title="Buffalo Jobs Data"
          lede={
            <>
              Job postings from {number(live.employers)} employers’ career sites
              in Buffalo and Western New York, read every day since{" "}
              {formatBuffaloDate(history.since)}. Free to download and reuse.
            </>
          }
        >
          <p className="text-control text-ink-2">
            Updated{" "}
            <time dateTime={summary.asOf}>
              {formatBuffaloDate(summary.asOf)}
            </time>{" "}
            · {number(history.postings)} WNY postings so far
          </p>
        </DetailHead>

        <div className="space-y-16">
          <div className="space-y-10">
            <Figures summary={summary} />
            <Access summary={summary} />
          </div>
          <Findings summary={summary} />
          <Preview rows={preview} total={live.jobs} />
          <Coverage coverage={coverage} frame={frame} />
          <SourceQualityTable scorecard={scorecard} />
          {publicRecords ? (
            <PublicRecordsSection counts={publicRecords} />
          ) : null}
          <Columns />
          <Reports reports={reports} />
          <Notes summary={summary} accuracy={accuracy} />
        </div>
      </article>
    </DetailPage>
  );
}
