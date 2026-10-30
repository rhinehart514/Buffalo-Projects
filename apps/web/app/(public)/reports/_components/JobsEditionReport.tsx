import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { ReportCorrections } from "./ReportCorrections";

import reading from "@/components/public/PublicReading.module.css";
import type { Sector, SourceTier } from "@/jobs/schema";
import {
  BUFFALO_PROJECTS_ORGANIZATION,
  JOBS_DATA_LICENSE_URL,
  serializeJsonLd,
  WESTERN_NEW_YORK,
} from "@/lib/jsonLd";
import { metaDescription } from "@/lib/searchSnippet";
import type { JobsEdition } from "@/reports/jobsEdition";
import {
  JOBS_EDITIONS_PATH,
  jobsEditionPath,
} from "@/reports/jobsEditionPaths";

const SITE_URL = "https://buffaloprojects.com";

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

const SOURCE_TIER_LABELS = new Map(
  Object.entries({
    "canonical-employer": "Employer career sites",
    "official-public": "Public-sector job boards",
    "local-board": "Local job boards",
    "official-program": "Program listings",
    "staffing-agency": "Staffing agencies",
    secondary: "Secondary listings",
    unknown: "Other sources",
  } satisfies Record<SourceTier, string>),
);

function reportTitle(edition: JobsEdition): string {
  return `Buffalo and WNY jobs snapshot — ${edition.monthLabel}`;
}

/** The newest edition, at the address that always shows the newest one. */
function latestTitle(edition: JobsEdition): string {
  return `Buffalo jobs report: ${edition.monthLabel} hiring snapshot`;
}

function reportUrl(edition: JobsEdition, latest = false): string {
  return `${SITE_URL}${latest ? JOBS_EDITIONS_PATH : jobsEditionPath(edition.edition)}`;
}

function csvPath(edition: JobsEdition): string {
  return `/reports/${edition.slug}.csv`;
}

function share(count: number, total: number): string {
  return total > 0 ? `${((count / total) * 100).toFixed(1)}%` : "0%";
}

function formatDay(day: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${day.slice(0, 10)}T12:00:00Z`));
}

function checkedWindow(edition: JobsEdition): string {
  const from = formatDay(edition.checkedFrom);
  const through = formatDay(edition.checkedThrough);
  return from === through ? `on ${from}` : `between ${from} and ${through}`;
}

function dollars(value: number | null, cents = false): string {
  if (value === null) {
    return "not published";
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  }).format(value);
}

function countOf(counts: JobsEdition["workModes"], key: string): number {
  return counts.find((entry) => entry.key === key)?.count ?? 0;
}

/** `latest` describes /reports/buffalo-jobs, which shows this edition. */
export function jobsEditionMetadata(
  edition: JobsEdition,
  { latest = false }: { latest?: boolean } = {},
): Metadata {
  const title = latest ? latestTitle(edition) : reportTitle(edition);
  const description = metaDescription(
    `${edition.openings.toLocaleString("en-US")} current openings at ${edition.employerCount} Buffalo and WNY employers, checked at ${edition.sourceCount} sources. Sectors, listing age, and published pay.`,
  );
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: reportUrl(edition, latest) },
    openGraph: {
      title,
      description,
      url: reportUrl(edition, latest),
      type: "article",
      publishedTime: edition.publishedOn,
      modifiedTime: edition.rebuiltOn,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

function StatGrid({ edition }: { edition: JobsEdition }) {
  const stats = [
    [edition.openings.toLocaleString("en-US"), "current openings"],
    [edition.employerCount, "employers"],
    [edition.sourceCount, "sources checked"],
    [share(edition.pay.listed, edition.openings), "with pay in our data"],
  ] as const;
  return (
    <section
      className="mt-12 grid gap-px border border-[var(--bp-border)] bg-[var(--bp-border)] sm:grid-cols-2 lg:grid-cols-4"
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

function ShareList({
  rows,
  total,
  label,
}: {
  rows: readonly { label: string; count: number }[];
  total: number;
  label: string;
}) {
  return (
    <ol className="mt-6 border-t border-border" aria-label={label}>
      {rows.map((row, index) => (
        <li
          key={row.label}
          className="grid grid-cols-[40px_1fr_auto_64px] gap-4 border-b border-border py-3"
        >
          <span className="eyebrow text-foreground-tertiary">
            {String(index + 1).padStart(2, "0")}
          </span>
          <span className="text-[var(--bp-text)]">{row.label}</span>
          <span className="text-foreground">{row.count}</span>
          <span className="text-right text-foreground-tertiary">
            {share(row.count, total)}
          </span>
        </li>
      ))}
    </ol>
  );
}

function EditionScope({
  edition,
  notComparableWith,
}: {
  edition: JobsEdition;
  notComparableWith?: JobsEdition | undefined;
}) {
  const excluded = edition.excludedSources ?? [];
  if (excluded.length === 0 && !notComparableWith) {
    return null;
  }
  const excludedTotal = excluded.reduce((sum, row) => sum + row.openings, 0);
  const excludedNames = excluded.map(
    (row) => `${row.openings} from ${row.organization}`,
  );
  return (
    <section
      className="mt-10 max-w-[72ch] space-y-4 border-l-4 border-[var(--bp-border-strong)] bg-[var(--bp-field-secondary)] px-5 py-4 text-[14px] leading-6 text-[var(--bp-text)]"
      aria-label="Scope of this edition"
    >
      {notComparableWith ? (
        <p>
          <strong>
            Not comparable with the {notComparableWith.monthLabel} edition.
          </strong>{" "}
          That edition counted{" "}
          {notComparableWith.openings.toLocaleString("en-US")} openings from{" "}
          {notComparableWith.sourceCount} sources; this one counts{" "}
          {edition.openings.toLocaleString("en-US")} from {edition.sourceCount}.
          The two editions read different sets of sources, so differences
          between their figures reflect what we collected, not a change in
          regional hiring.
        </p>
      ) : null}
      {excluded.length > 0 ? (
        <p>
          <strong>
            {excludedTotal.toLocaleString("en-US")} openings left out.
          </strong>{" "}
          The snapshot also held {listPhrase(excludedNames)}. Those job
          boards&rsquo; robots.txt files disallow the pages we read, so we
          stopped reading them on {formatDay(excluded[0]!.pausedOn)} and took
          down what they had published. This edition leaves them out, and every
          figure on this page and in the CSV excludes them. The same
          employers&rsquo; openings from other sources stay in.
        </p>
      ) : null}
    </section>
  );
}

function listPhrase(items: readonly string[]): string {
  if (items.length <= 2) {
    return items.join(" and ");
  }
  return `${items.slice(0, -1).join(", ")}, and ${items.at(-1)}`;
}

export function JobsEditionReport({
  edition,
  notComparableWith,
  latest = false,
  after = null,
}: {
  edition: JobsEdition;
  /** An earlier edition whose figures must not be read as a trend. */
  notComparableWith?: JobsEdition | null | undefined;
  /** Rendered at /reports/buffalo-jobs, the address of the newest edition. */
  latest?: boolean;
  /** Sections after the method, such as the list of past editions. */
  after?: ReactNode;
}) {
  const url = reportUrl(edition, latest);
  const [first, second] = edition.employers;
  const leadingPair = (first?.count ?? 0) + (second?.count ?? 0);
  const topTen = edition.employers.reduce((sum, row) => sum + row.count, 0);
  const age = edition.listingAge;
  const dated = edition.openings - age.unknown;
  const knownWorkMode =
    edition.openings - countOf(edition.workModes, "unknown");
  const knownEmploymentType =
    edition.openings - countOf(edition.employmentTypes, "unknown");
  const { salaried, hourly } = edition.pay;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: latest ? latestTitle(edition) : reportTitle(edition),
        datePublished: edition.publishedOn,
        dateModified: edition.rebuiltOn,
        url,
        author: BUFFALO_PROJECTS_ORGANIZATION,
      },
      {
        "@type": "Dataset",
        name: `Buffalo and Western New York current job openings, ${edition.monthLabel}`,
        description: `${edition.openings} current job openings from ${edition.employerCount} Buffalo and Western New York employers, checked at ${edition.sourceCount} credited sources ${checkedWindow(edition)}. Each row names its employer, location, published pay, evidence basis, and source.`,
        url,
        keywords: [
          "Buffalo jobs",
          "Western New York jobs",
          "job openings",
          "labor market",
        ],
        license: JOBS_DATA_LICENSE_URL,
        isAccessibleForFree: true,
        temporalCoverage: `${edition.checkedFrom}/${edition.checkedThrough}`,
        spatialCoverage: WESTERN_NEW_YORK,
        dateModified: edition.rebuiltOn,
        creator: BUFFALO_PROJECTS_ORGANIZATION,
        measurementTechnique: `${SITE_URL}/methodology/jobs-and-events`,
        distribution: {
          "@type": "DataDownload",
          encodingFormat: "text/csv",
          contentUrl: `${SITE_URL}${csvPath(edition)}`,
        },
      },
    ],
  };

  return (
    <article className={`bp-system ${reading["page"]}`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
      />
      <header className="border-t-4 border-[var(--bp-signal-active)] pt-8">
        <p className="eyebrow">
          Original regional analysis / {edition.monthLabel} edition
        </p>
        <h1 className={reading["title"]}>Buffalo and WNY jobs snapshot</h1>
        <p className={reading["introduction"]}>
          Buffalo Projects found {edition.openings.toLocaleString("en-US")}{" "}
          current openings across {edition.employerCount} employers, each
          checked at one of {edition.sourceCount} credited sources{" "}
          {checkedWindow(edition)}.
        </p>
        <a
          className="focus-blue mt-7 inline-flex min-h-11 items-center border border-[var(--bp-border-strong)] px-4 text-[12px] text-[var(--bp-text)] hover:border-[var(--bp-signal-active)] hover:text-[var(--bp-signal-selected)]"
          href={csvPath(edition)}
          download
        >
          Download all {edition.openings} rows as CSV
        </a>
      </header>

      <ReportCorrections publishedOn={edition.publishedOn} />

      <StatGrid edition={edition} />

      <EditionScope
        edition={edition}
        notComparableWith={notComparableWith ?? undefined}
      />

      <div className="mt-14 max-w-[72ch] space-y-14 text-[15px] leading-7 text-[var(--bp-text-muted)]">
        <section>
          <h2 className="text-[26px] font-medium text-foreground">
            A few employers hold most of the openings
          </h2>
          <p className="mt-4">
            {first && second
              ? `${first.key} and ${second.key} together posted ${leadingPair} openings, ${share(leadingPair, edition.openings)} of the edition. `
              : null}
            The ten largest employers account for{" "}
            {share(topTen, edition.openings)}. That describes the collected
            inventory, not all hiring in the regional economy: a large employer
            with its own career site is easier to check completely than many
            small ones.
          </p>
          <ShareList
            label="Largest employers by openings"
            total={edition.openings}
            rows={edition.employers.map((row) => ({
              label: row.key,
              count: row.count,
            }))}
          />
        </section>

        <section>
          <h2 className="text-[26px] font-medium text-foreground">
            Openings by sector
          </h2>
          <p className="mt-4">
            Each source is assigned the sector of its employer or board.
          </p>
          <ShareList
            label="Openings by sector"
            total={edition.openings}
            rows={edition.sectors.map((row) => ({
              label: SECTOR_LABELS[row.key as Sector] ?? row.key,
              count: row.count,
            }))}
          />
        </section>

        <section>
          <h2 className="text-[26px] font-medium text-foreground">
            How long listings had been up
          </h2>
          <p className="mt-4">
            {dated} listings stated when they were posted. Of those,{" "}
            {age.withinWeek} ({share(age.withinWeek, dated)}) were a week old or
            newer, {age.withinMonth} ({share(age.withinMonth, dated)}) were 8 to
            30 days old, and {age.overMonth} ({share(age.overMonth, dated)}) had
            been up more than 30 days when checked. A long-running listing can
            be a hard-to-fill role, a standing requisition, or a posting the
            employer has not taken down.
          </p>
        </section>

        <section>
          <h2 className="text-[26px] font-medium text-foreground">
            Published pay
          </h2>
          <p className="mt-4">
            {edition.pay.listed} listings (
            {share(edition.pay.listed, edition.openings)}) published pay.
            {edition.pay.sources !== undefined &&
            edition.pay.sources < edition.sourceCount
              ? ` All of them came from ${edition.pay.sources} of the ${edition.sourceCount} sources; postings from the other sources were collected without pay, so this share reflects what we collected, not how many employers state pay.`
              : null}
            {salaried.count > 0
              ? ` Across ${salaried.count} salaried ranges, the median low end was ${dollars(salaried.medianLow)} and the median high end was ${dollars(salaried.medianHigh)} a year.`
              : null}
            {hourly.count > 0
              ? ` Across ${hourly.count} hourly ranges, the medians were ${dollars(hourly.medianLow, true)} and ${dollars(hourly.medianHigh, true)} an hour.`
              : null}{" "}
            Pay counts only ranges the employer stated; ranges a job board
            estimated are left out. These describe the listings that chose to
            publish pay, not wages across the region.
          </p>
        </section>

        <section>
          <h2 className="text-[26px] font-medium text-foreground">
            Many details go unstated
          </h2>
          <p className="mt-4">
            Work arrangement was stated for {knownWorkMode} listings (
            {share(knownWorkMode, edition.openings)}):{" "}
            {countOf(edition.workModes, "onsite")} on-site,{" "}
            {countOf(edition.workModes, "hybrid")} hybrid, and{" "}
            {countOf(edition.workModes, "remote")} remote. Employment type was
            stated for {knownEmploymentType} (
            {share(knownEmploymentType, edition.openings)}), of which{" "}
            {countOf(edition.employmentTypes, "full_time")} were full-time.
            Buffalo Projects leaves the rest unknown instead of estimating.
          </p>
        </section>

        <section>
          <h2 className="text-[26px] font-medium text-foreground">
            Where the listings came from
          </h2>
          <ShareList
            label="Openings by source type"
            total={edition.openings}
            rows={edition.sourceTiers.map((row) => ({
              label: SOURCE_TIER_LABELS.get(row.key) ?? row.key,
              count: row.count,
            }))}
          />
          {edition.carriedForward > 0 ? (
            <p className="mt-5">
              {edition.carriedForward} listings came from sources whose final
              check failed. They are included because the same source had
              confirmed them within the checking window, and each row in the CSV
              marks this as <code>retained-after-failure</code>.
            </p>
          ) : null}
        </section>

        <section className="border-t border-border pt-8">
          <h2 className="text-[22px] font-medium text-foreground">
            Method and reuse
          </h2>
          <p className="mt-4">
            Published {formatDay(edition.publishedOn)}. The figures are fixed to
            the snapshot generated {formatDay(edition.snapshotGeneratedAt)} and
            rebuilt from it on {formatDay(edition.rebuiltOn)}; they do not
            change as the live index updates. Listings can change after
            checking, sources can fail, and this is not a complete census of
            regional hiring.
          </p>
          <p className="mt-5">
            Reuse the figures and CSV with credit to Buffalo Projects and a link
            to this page. Read the{" "}
            <Link
              className="focus-blue text-foreground underline underline-offset-4"
              href="/methodology/jobs-and-events"
            >
              jobs and events methodology
            </Link>{" "}
            or search{" "}
            <Link
              className="focus-blue text-foreground underline underline-offset-4"
              href="/jobs"
            >
              current openings
            </Link>
            .
          </p>
        </section>
      </div>
      {after}
    </article>
  );
}
