import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { ReportCorrections } from "./ReportCorrections";

import reading from "@/components/public/PublicReading.module.css";
import {
  COMPUTER_OCCUPATION_SOC_CODES,
  ONET_ATTRIBUTION,
  ONET_LICENSE_URL,
  ONET_SOURCE_URL,
  TECH_ENABLED_SOC_CODES,
} from "@/jobs/occupations";
import {
  BUFFALO_PROJECTS_ORGANIZATION,
  breadcrumbList,
  JOBS_DATA_LICENSE_URL,
  serializeJsonLd,
  WESTERN_NEW_YORK,
} from "@/lib/jsonLd";
import { metaDescription } from "@/lib/searchSnippet";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import {
  PULSE_COMPARABLE_FROM,
  type PulseGroup,
  type PulseSlice,
  type TechPulseEdition,
} from "@/reports/techPulse";

const SITE_URL = "https://buffaloprojects.com";
export const TECH_PULSE_PATH = "/reports/tech-hiring-pulse";

/** Medians over fewer disclosed postings than this are left unpublished. */
const MIN_PAY_SAMPLE = 5;

const SENIORITY_LABELS = {
  intern: "Internship",
  entry: "Entry level",
  mid: "Mid level",
  senior: "Senior",
  lead: "Lead or manager",
  executive: "Executive",
} as const;

const WORK_MODE_LABELS = {
  onsite: "On-site",
  hybrid: "Hybrid",
  remote: "Remote",
} as const;

export function techPulsePath(edition: TechPulseEdition): string {
  return `${TECH_PULSE_PATH}/${edition.edition}`;
}

function csvPath(edition: TechPulseEdition): string {
  return `/reports/tech-hiring-pulse-${edition.edition}.csv`;
}

function editionName(edition: TechPulseEdition): string {
  return edition.kind === "baseline"
    ? `${edition.monthLabel} baseline edition`
    : `${edition.monthLabel} edition`;
}

function reportTitle(edition: TechPulseEdition): string {
  return `WNY Tech Hiring Pulse — ${editionName(edition)}`;
}

function number(value: number): string {
  return value.toLocaleString("en-US");
}

function share(count: number, total: number): string {
  return total > 0 ? `${((count / total) * 100).toFixed(1)}%` : "—";
}

function percent(value: number | null): string {
  return value === null ? "—" : `${(value * 100).toFixed(1)}%`;
}

function dollars(value: number | null): string {
  return value === null
    ? "—"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      }).format(Math.round(value / 100) * 100);
}

/** A group's median pay, withheld when too few postings disclosed pay. */
function groupPay(group: PulseGroup): string {
  const disclosed = Math.round((group.disclosedShare ?? 0) * group.active);
  return disclosed >= MIN_PAY_SAMPLE ? dollars(group.medianAnnual) : "—";
}

function formatDay(day: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${day.slice(0, 10)}T12:00:00Z`));
}

function period(edition: TechPulseEdition): string {
  const { from, to } = edition.period;
  return from === to
    ? `on ${formatDay(from)}`
    : `from ${formatDay(from)} to ${formatDay(to)}`;
}

function countOf(groups: readonly PulseGroup[], value: string | null): number {
  return groups.find((group) => group.value === value)?.active ?? 0;
}

export function techPulseMetadata(edition: TechPulseEdition): Metadata {
  const title = reportTitle(edition);
  const url = `${SITE_URL}${techPulsePath(edition)}`;
  const description = metaDescription(
    `${number(edition.all.active)} tech job postings in Buffalo and WNY, ${editionName(edition)}, from ${edition.coverage.employers.length} employers: occupations, seniority, pay disclosure, and work arrangement. Open data.`,
  );
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: {
      images: [SITE_SHARE_IMAGE],
      title,
      description,
      url,
      type: "article",
      publishedTime: edition.publishedOn,
      modifiedTime: edition.rebuiltOn,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [SITE_SHARE_IMAGE.url],
    },
  };
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="break-inside-avoid-page">
      <h2 className="text-[26px] font-medium text-foreground print:text-[20px]">
        {title}
      </h2>
      {children}
    </section>
  );
}

interface Column<Row> {
  heading: string;
  cell: (row: Row) => ReactNode;
  numeric?: boolean;
}

function Table<Row>({
  caption,
  columns,
  rows,
  rowKey,
}: {
  caption: string;
  columns: readonly Column<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
}) {
  return (
    <table className="mt-6 w-full border-collapse text-[14px] leading-6 break-inside-avoid">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr className="border-b border-[var(--bp-border-strong)]">
          {columns.map((column) => (
            <th
              key={column.heading}
              scope="col"
              className={`py-2 pr-4 text-[11px] font-medium text-foreground-tertiary last:pr-0 ${column.numeric ? "text-right" : "text-left"}`}
            >
              {column.heading}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={rowKey(row)} className="border-b border-border">
            {columns.map((column) => (
              <td
                key={column.heading}
                className={`py-2 pr-4 last:pr-0 ${column.numeric ? "text-right tabular-nums text-foreground" : "text-[var(--bp-text)]"}`}
              >
                {column.cell(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function StatGrid({ edition }: { edition: TechPulseEdition }) {
  const coded = edition.coding.tech + edition.coding.other > 0;
  // Figures that need coded postings are left out until coding lands,
  // rather than shown as "Pending".
  const stats = [
    coded ? [number(edition.tech.active), "tech postings"] : null,
    [number(edition.all.active), "all postings"],
    coded
      ? [
          share(
            edition.tech.active,
            edition.coding.tech + edition.coding.other,
          ),
          "tech share of coded postings",
        ]
      : null,
    [number(edition.coverage.employers.length), "employers covered"],
  ].filter((stat): stat is [string, string] => stat !== null);
  return (
    <section
      className={`mt-12 grid gap-px border border-[var(--bp-border)] bg-[var(--bp-border)] sm:grid-cols-2 ${stats.length === 4 ? "lg:grid-cols-4 print:grid-cols-4" : "print:grid-cols-2"}`}
      aria-label="Edition totals"
    >
      {stats.map(([value, label]) => (
        <div key={label} className="bg-[var(--bp-field-secondary)] p-5">
          <p className="text-[30px] font-semibold tracking-[-0.04em] text-[var(--bp-text)]">
            {value}
          </p>
          <p className="mt-1 text-[11px] text-[var(--bp-text-muted)]">
            {label}
          </p>
        </div>
      ))}
    </section>
  );
}

/** Tech when postings are coded, otherwise every posting, and its label. */
function primarySlice(edition: TechPulseEdition): {
  slice: PulseSlice;
  noun: string;
} {
  return edition.coding.tech > 0
    ? { slice: edition.tech, noun: "tech postings" }
    : { slice: edition.all, noun: "postings (all occupations)" };
}

function Movement({ edition }: { edition: TechPulseEdition }) {
  const tech = edition.tech.movement;
  const all = edition.all.movement;
  if (!tech || !all) {
    return (
      <Section title="Why this edition has no movement">
        <p className="mt-4">
          On {formatDay(PULSE_COMPARABLE_FROM)} Buffalo Projects widened the
          sources it collects. Postings that appeared that day were mostly new
          coverage, not new hiring, so openings and closings before it cannot be
          compared with those after. This baseline edition reports only the
          postings listed {period(edition)}. The first monthly edition, October
          2026, will report new and closed postings for the whole month.
        </p>
      </Section>
    );
  }
  const rows = [
    ["New postings", tech.opened, all.opened],
    ["Of which relisted after removal", tech.reopened, all.reopened],
    ["Closed postings", tech.closed, all.closed],
    ["Listed at month end", edition.tech.activeAtEnd, edition.all.activeAtEnd],
  ] as const;
  return (
    <Section title={`Movement in ${edition.monthLabel}`}>
      <p className="mt-4">
        Totals for the whole month. A posting is new the first time its source
        lists it and closed when its source stops listing it. Postings already
        listed when a source was first collected ({number(all.onboarded)} this
        month) measure wider coverage, not hiring, and are not counted as new.
      </p>
      <Table
        caption="New and closed postings this month"
        rowKey={(row) => row[0]}
        rows={rows}
        columns={[
          { heading: "", cell: (row) => row[0] },
          { heading: "Tech", cell: (row) => number(row[1]), numeric: true },
          {
            heading: "All postings",
            cell: (row) => number(row[2]),
            numeric: true,
          },
        ]}
      />
    </Section>
  );
}

function Employers({ edition }: { edition: TechPulseEdition }) {
  const { slice, noun } = primarySlice(edition);
  const movement = slice.movement !== null;
  return (
    <Section title="Who is hiring">
      <p className="mt-4">
        The ten employers with the most {noun} {period(edition)}. Large
        employers with their own career systems are easier to collect completely
        than many small ones, so this describes the covered employers, not the
        whole regional market.
      </p>
      <Table
        caption={`Employers with the most ${noun}`}
        rowKey={(row) => row.value ?? "unnamed"}
        rows={slice.employers}
        columns={[
          { heading: "Employer", cell: (row) => row.label ?? "Not named" },
          {
            heading: "Postings",
            cell: (row) => number(row.active),
            numeric: true,
          },
          {
            heading: "Share",
            cell: (row) => share(row.active, slice.active),
            numeric: true,
          },
          ...(movement
            ? [
                {
                  heading: "New",
                  cell: (row: PulseGroup) => number(row.opened ?? 0),
                  numeric: true,
                },
                {
                  heading: "Closed",
                  cell: (row: PulseGroup) => number(row.closed ?? 0),
                  numeric: true,
                },
              ]
            : []),
        ]}
      />
    </Section>
  );
}

function Occupations({ edition }: { edition: TechPulseEdition }) {
  const coded = edition.coding.tech + edition.coding.other;
  const total = coded + edition.coding.uncoded;
  if (edition.coding.tech === 0) {
    return (
      <Section title="Which roles">
        <p className="mt-4">
          {coded === 0
            ? `This edition was frozen before postings were coded to occupations, so it cannot yet say which ${number(total)} postings are tech roles. Tech counts, top occupations, and tech pay appear from the first edition built after coding.`
            : `${number(coded)} of ${number(total)} postings were coded to an occupation and none were tech occupations.`}
        </p>
      </Section>
    );
  }
  return (
    <Section title="Which roles">
      <p className="mt-4">
        Each posting is coded to one O*NET-SOC occupation from its title and
        description. {number(coded)} of {number(total)} postings (
        {share(coded, total)}) were coded; uncoded postings are not counted as
        tech. Median advertised pay is the midpoint of each disclosed range,
        with hourly pay annualized at 2,080 hours, and is withheld when fewer
        than {MIN_PAY_SAMPLE} postings disclosed pay.
      </p>
      <Table
        caption="Most common tech occupations"
        rowKey={(row) => row.value ?? "uncoded"}
        rows={edition.tech.occupations}
        columns={[
          { heading: "O*NET occupation", cell: (row) => row.label },
          { heading: "SOC", cell: (row) => row.value?.slice(0, 7) },
          {
            heading: "Postings",
            cell: (row) => number(row.active),
            numeric: true,
          },
          {
            heading: "Pay disclosed",
            cell: (row) => percent(row.disclosedShare),
            numeric: true,
          },
          { heading: "Median pay", cell: groupPay, numeric: true },
        ]}
      />
    </Section>
  );
}

function Seniority({ edition }: { edition: TechPulseEdition }) {
  const { slice, noun } = primarySlice(edition);
  const stated = slice.active - countOf(slice.seniority, null);
  const entry =
    countOf(slice.seniority, "intern") + countOf(slice.seniority, "entry");
  const rows = Object.entries(SENIORITY_LABELS).map(([value, label]) => ({
    value,
    label,
    count: countOf(slice.seniority, value),
  }));
  return (
    <Section title="Seniority">
      <p className="mt-4">
        Seniority was stated or classified for {number(stated)} of{" "}
        {number(slice.active)} {noun} ({share(stated, slice.active)}). Of those,{" "}
        {share(entry, stated)} were internships or entry-level roles. Browse
        current{" "}
        <Link
          className="focus-blue text-foreground underline underline-offset-4"
          href="/jobs/entry-level-it"
        >
          entry-level IT openings
        </Link>
        .
      </p>
      <Table
        caption={`Seniority of ${noun}`}
        rowKey={(row) => row.value}
        rows={rows}
        columns={[
          { heading: "Level", cell: (row) => row.label },
          {
            heading: "Postings",
            cell: (row) => number(row.count),
            numeric: true,
          },
          {
            heading: "Share of stated",
            cell: (row) => share(row.count, stated),
            numeric: true,
          },
        ]}
      />
    </Section>
  );
}

function Pay({ edition }: { edition: TechPulseEdition }) {
  const coded = edition.coding.tech > 0;
  const rows = [
    ...(coded ? [["Tech postings", edition.tech] as const] : []),
    ["All postings", edition.all] as const,
  ];
  return (
    <Section title="Advertised pay">
      <p className="mt-4">
        New York&apos;s pay transparency law (Labor Law § 194-b, in effect since
        September 17, 2023) requires employers with four or more employees to
        include a good-faith pay range when advertising a job performed at least
        partly in New York, which is why most postings here disclose pay.
        Figures are advertised ranges, not wages paid.
      </p>
      <Table
        caption="Pay disclosure and median advertised pay"
        rowKey={(row) => row[0]}
        rows={rows}
        columns={[
          { heading: "", cell: (row) => row[0] },
          {
            heading: "Postings",
            cell: (row) => number(row[1].active),
            numeric: true,
          },
          {
            heading: "Pay disclosed",
            cell: (row) => percent(row[1].pay.disclosedShare),
            numeric: true,
          },
          {
            heading: "Median annual pay",
            cell: (row) => dollars(row[1].pay.medianAnnual),
            numeric: true,
          },
        ]}
      />
    </Section>
  );
}

function WorkArrangement({ edition }: { edition: TechPulseEdition }) {
  const { slice, noun } = primarySlice(edition);
  const stated = slice.active - countOf(slice.workModes, "unknown");
  const rows = Object.entries(WORK_MODE_LABELS).map(([value, label]) => ({
    value,
    label,
    count: countOf(slice.workModes, value),
  }));
  return (
    <Section title="Remote, hybrid, and on-site">
      <p className="mt-4">
        Work arrangement was stated for {number(stated)} of{" "}
        {number(slice.active)} {noun} ({share(stated, slice.active)}). The rest
        are left unknown instead of estimated.
      </p>
      <Table
        caption={`Work arrangement of ${noun}`}
        rowKey={(row) => row.value}
        rows={rows}
        columns={[
          { heading: "Arrangement", cell: (row) => row.label },
          {
            heading: "Postings",
            cell: (row) => number(row.count),
            numeric: true,
          },
          {
            heading: "Share of stated",
            cell: (row) => share(row.count, stated),
            numeric: true,
          },
        ]}
      />
    </Section>
  );
}

function Methodology({
  edition,
  editions,
}: {
  edition: TechPulseEdition;
  editions: readonly TechPulseEdition[];
}) {
  const url = `${SITE_URL}${techPulsePath(edition)}`;
  const socCodes = [
    ...Object.entries(COMPUTER_OCCUPATION_SOC_CODES),
    ...Object.entries(TECH_ENABLED_SOC_CODES),
  ];
  const missing = edition.days - edition.observedDays;
  return (
    <section className="border-t border-border pt-8">
      <h2 className="text-[22px] font-medium text-foreground">Method</h2>

      <h3 className="mt-6 text-[15px] font-semibold text-foreground">
        Sources and coverage
      </h3>
      <p className="mt-2">
        Postings come from {edition.coverage.sources} sources: employers&apos;
        own career systems, read directly, plus the 43North job board for its
        portfolio companies. Only postings placed in Western New York are
        counted. The index refreshes about once a day; a posting closes on the
        first refresh where its source no longer lists it, and when a
        source&apos;s check fails its postings are carried forward rather than
        closed. This edition covers {edition.coverage.employers.length}{" "}
        employers, not the whole regional market: small employers, staffing
        agencies, and general job boards are not collected.
      </p>
      <p className="mt-2">
        {edition.kind === "baseline"
          ? `Figures are the postings listed in the last refresh of the month, ${formatDay(edition.snapshotAt)}.`
          : `Refreshes ran on ${edition.observedDays} of the month's ${edition.days} days${missing > 0 ? `; openings and closings on the ${missing} missed days are counted on the next refresh, which is why this report gives monthly totals and never daily ones` : ""}. Breakdowns count every posting listed at any refresh in the month.`}
      </p>
      <ul className="mt-4 columns-1 gap-8 text-[13px] leading-6 sm:columns-2 print:columns-2">
        {edition.coverage.employers.map((employer) => (
          <li key={employer.label} className="break-inside-avoid">
            {employer.label}{" "}
            <span className="text-foreground-tertiary">
              {number(employer.active)}
            </span>
          </li>
        ))}
      </ul>

      <h3 className="mt-8 text-[15px] font-semibold text-foreground">
        What counts as tech
      </h3>
      <p className="mt-2">
        A tech posting is one coded to a 2018 SOC computer occupation or one of
        five tech-enabled occupations, each at the six-digit level so counts
        join BLS Occupational Employment and Wage Statistics directly. Graphic
        designers, postsecondary computer science teachers, and engineering
        outside computing are not counted.
      </p>
      <ul className="mt-3 columns-1 gap-8 text-[13px] leading-6 sm:columns-2 print:columns-2">
        {socCodes.map(([code, title]) => (
          <li key={code} className="break-inside-avoid">
            <span className="tabular-nums text-foreground">{code}</span> {title}
          </li>
        ))}
      </ul>

      <h3 className="mt-8 text-[15px] font-semibold text-foreground">
        Occupation data
      </h3>
      <p className="mt-2 text-[13px] leading-6">
        {ONET_ATTRIBUTION}{" "}
        <a
          className="focus-blue underline underline-offset-4"
          href={ONET_SOURCE_URL}
        >
          O*NET database
        </a>
        ,{" "}
        <a
          className="focus-blue underline underline-offset-4"
          href={ONET_LICENSE_URL}
        >
          CC BY 4.0
        </a>
        .
      </p>

      <h3 className="mt-8 text-[15px] font-semibold text-foreground">
        Citing this edition
      </h3>
      <p className="mt-2">
        Published {formatDay(edition.publishedOn)} and fixed to the job history
        at commit{" "}
        <code className="text-[13px]">{edition.sourceCommit.slice(0, 9)}</code>;
        the figures do not change as the live index updates. Reuse the figures
        and{" "}
        <a
          className="focus-blue text-foreground underline underline-offset-4"
          href={csvPath(edition)}
          download
        >
          CSV tables
        </a>{" "}
        with credit:
      </p>
      <p className="mt-3 border-l-2 border-[var(--bp-border-strong)] pl-4 text-[14px]">
        Buffalo Projects. WNY Tech Hiring Pulse, {editionName(edition)}.
        Published {formatDay(edition.publishedOn)}. {url}
      </p>
      <p className="mt-4">
        See also the{" "}
        <Link
          className="focus-blue text-foreground underline underline-offset-4"
          href="/methodology/jobs-and-events"
        >
          jobs and events methodology
        </Link>{" "}
        and{" "}
        <Link
          className="focus-blue text-foreground underline underline-offset-4"
          href="/jobs"
        >
          current openings
        </Link>
        .
      </p>

      {editions.length > 1 ? (
        <nav className="mt-8 print:hidden" aria-label="Editions">
          <h3 className="text-[15px] font-semibold text-foreground">
            All editions
          </h3>
          <ul className="mt-2 space-y-1">
            {editions.map((entry) => (
              <li key={entry.edition}>
                <Link
                  className="focus-blue text-foreground underline underline-offset-4"
                  href={techPulsePath(entry)}
                  aria-current={
                    entry.edition === edition.edition ? "page" : undefined
                  }
                >
                  {editionName(entry)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </section>
  );
}

export function TechPulseReport({
  edition,
  editions,
}: {
  edition: TechPulseEdition;
  editions: readonly TechPulseEdition[];
}) {
  const url = `${SITE_URL}${techPulsePath(edition)}`;
  const coded = edition.coding.tech + edition.coding.other > 0;
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: reportTitle(edition),
        datePublished: edition.publishedOn,
        dateModified: edition.rebuiltOn,
        url,
        author: BUFFALO_PROJECTS_ORGANIZATION,
      },
      {
        "@type": "Dataset",
        name: `WNY Tech Hiring Pulse, ${editionName(edition)}`,
        description: `Aggregate tables of ${edition.all.active} job postings from ${edition.coverage.employers.length} Buffalo and Western New York employers ${period(edition)}: tech and all postings by employer, O*NET-SOC occupation, seniority, pay disclosure and median advertised pay, and work arrangement.`,
        url,
        keywords: [
          "Buffalo tech jobs",
          "Western New York tech workforce",
          "job postings",
          "O*NET-SOC",
          "labor market",
        ],
        isAccessibleForFree: true,
        temporalCoverage: `${edition.period.from}/${edition.period.to}`,
        spatialCoverage: WESTERN_NEW_YORK,
        datePublished: edition.publishedOn,
        dateModified: edition.rebuiltOn,
        creator: BUFFALO_PROJECTS_ORGANIZATION,
        license: JOBS_DATA_LICENSE_URL,
        measurementTechnique: url,
        distribution: {
          "@type": "DataDownload",
          encodingFormat: "text/csv",
          contentUrl: `${SITE_URL}${csvPath(edition)}`,
        },
      },
      breadcrumbList([
        { name: "Buffalo Projects", url: SITE_URL },
        { name: "WNY Tech Hiring Pulse", url: `${SITE_URL}${TECH_PULSE_PATH}` },
        { name: editionName(edition), url },
      ]),
    ],
  };

  return (
    <article className={`bp-system ${reading["page"]} print:w-full print:py-0`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
      />
      <header className="border-t-4 border-[var(--bp-signal-active)] pt-8">
        <p className="eyebrow">
          Original regional analysis / {editionName(edition)}
        </p>
        <h1 className={reading["title"]}>WNY Tech Hiring Pulse</h1>
        <p className={reading["introduction"]}>
          {coded
            ? `${number(edition.tech.active)} tech postings among ${number(edition.all.active)} Western New York job postings ${period(edition)}, from ${edition.coverage.employers.length} employers at ${edition.coverage.sources} sources, mostly the employers' own career systems.`
            : `${number(edition.all.active)} Western New York job postings ${period(edition)}, from ${edition.coverage.employers.length} employers at ${edition.coverage.sources} sources, mostly the employers' own career systems. This edition sets the baseline later months are compared against.`}
        </p>
        <p className="mt-4 max-w-[62ch] text-[13px] leading-6 text-[var(--bp-text-muted)]">
          Coverage caveat: these are the postings of the{" "}
          {edition.coverage.employers.length} employers Buffalo Projects
          collects, not the whole regional job market.
        </p>
        <a
          className="focus-blue mt-7 inline-flex min-h-11 items-center border border-[var(--bp-border-strong)] px-4 text-[12px] text-[var(--bp-text)] hover:border-[var(--bp-signal-active)] hover:text-[var(--bp-signal-selected)] print:hidden"
          href={csvPath(edition)}
          download
        >
          Download the tables as CSV
        </a>
      </header>

      <ReportCorrections publishedOn={edition.publishedOn} />

      <StatGrid edition={edition} />

      <div className="mt-14 max-w-[72ch] space-y-14 text-[15px] leading-7 text-[var(--bp-text-muted)] print:max-w-none print:space-y-8 print:text-[12px] print:leading-5">
        <Movement edition={edition} />
        <Occupations edition={edition} />
        <Employers edition={edition} />
        <Seniority edition={edition} />
        <Pay edition={edition} />
        <WorkArrangement edition={edition} />
        <Methodology edition={edition} editions={editions} />
      </div>
    </article>
  );
}
