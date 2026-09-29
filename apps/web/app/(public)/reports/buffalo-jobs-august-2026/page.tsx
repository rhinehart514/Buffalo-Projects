import type { Metadata } from "next";
import Link from "next/link";

import reading from "@/components/public/PublicReading.module.css";
import {
  formatPublicJobValue,
  readPublicJobPublication,
} from "@/composition/publicJobReads";
import {
  BUFFALO_PROJECTS_ORGANIZATION,
  serializeJsonLd,
  WESTERN_NEW_YORK,
} from "@/lib/jsonLd";

const SITE_URL = "https://buffaloprojects.com";
const REPORT_URL = `${SITE_URL}/reports/buffalo-jobs-august-2026`;
const publication = readPublicJobPublication();

export const metadata: Metadata = {
  title: { absolute: "Buffalo and WNY jobs snapshot — August 2026" },
  description: `An original, source-attributed analysis of ${publication.openingCount} current openings across Buffalo and Western New York, including employer concentration and data coverage.`,
  alternates: { canonical: REPORT_URL },
  openGraph: {
    title: "Buffalo and WNY jobs snapshot — August 2026",
    description: `${publication.openingCount} current openings across ${publication.employerCount} employers and ${publication.sourceCount} source inventories.`,
    url: REPORT_URL,
    type: "article",
  },
};

function percentage(value: number): string {
  return `${((value / publication.openingCount) * 100).toFixed(1)}%`;
}

export default function BuffaloJobsReport() {
  const published = new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(publication.generatedAt));
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: "Buffalo and WNY jobs snapshot — August 2026",
        datePublished: "2026-08-14",
        dateModified: publication.generatedAt,
        url: REPORT_URL,
        author: BUFFALO_PROJECTS_ORGANIZATION,
      },
      {
        "@type": "Dataset",
        name: "Buffalo and Western New York current job openings, August 2026",
        description: `${publication.openingCount} current job openings from ${publication.employerCount} Buffalo and Western New York employers, collected from ${publication.sourceCount} credited source inventories. Each row names its employer, location, published pay, and source.`,
        url: REPORT_URL,
        keywords: [
          "Buffalo jobs",
          "Western New York jobs",
          "job openings",
          "labor market",
        ],
        isAccessibleForFree: true,
        temporalCoverage: "2026-08",
        spatialCoverage: WESTERN_NEW_YORK,
        dateModified: publication.generatedAt,
        creator: BUFFALO_PROJECTS_ORGANIZATION,
        measurementTechnique: `${SITE_URL}/methodology/jobs-and-events`,
        distribution: {
          "@type": "DataDownload",
          encodingFormat: "text/csv",
          contentUrl: `${SITE_URL}/reports/buffalo-jobs-august-2026.csv`,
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
        <p className="eyebrow">Original regional analysis / August 2026</p>
        <h1 className={reading["title"]}>Buffalo and WNY jobs snapshot</h1>
        <p className={reading["introduction"]}>
          Buffalo Projects found{" "}
          {publication.openingCount.toLocaleString("en-US")} current openings
          across {publication.employerCount} employers and{" "}
          {publication.sourceCount} credited source inventories in its{" "}
          {published} snapshot.
        </p>
        <a
          className="focus-blue mt-7 inline-flex min-h-11 items-center border border-[var(--bp-border-strong)] px-4 text-[12px] text-[var(--bp-text)] hover:border-[var(--bp-signal-active)] hover:text-[var(--bp-signal-selected)]"
          href="/reports/buffalo-jobs-august-2026.csv"
        >
          Download the source-attributed CSV
        </a>
      </header>

      <section
        className="mt-12 grid gap-px border border-[var(--bp-border)] bg-[var(--bp-border)] sm:grid-cols-2 lg:grid-cols-4"
        aria-label="Snapshot totals"
      >
        {[
          [publication.openingCount, "current openings"],
          [publication.employerCount, "employers"],
          [publication.sourceCount, "source inventories"],
          [percentage(publication.payCount), "with published pay"],
        ].map(([value, label]) => (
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

      <div className="mt-14 max-w-[72ch] space-y-14 text-[15px] leading-7 text-[var(--bp-text-muted)]">
        <section>
          <h2 className="text-[26px] font-medium text-foreground">
            The inventory is concentrated
          </h2>
          <p className="mt-4">
            The largest employers account for much of the snapshot. That is a
            statement about this collected inventory—not a claim about all
            hiring in the regional economy.
          </p>
          <ol className="mt-6 border-t border-border">
            {publication.employerCollections
              .slice(0, 10)
              .map((employer, index) => (
                <li
                  key={employer.slug}
                  className="grid grid-cols-[40px_1fr_auto] gap-4 border-b border-border py-3"
                >
                  <span className="eyebrow text-foreground-tertiary">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <Link
                    className="focus-blue text-[var(--bp-text)] underline decoration-transparent underline-offset-4 hover:text-[var(--bp-signal-selected)] hover:decoration-[var(--bp-signal-active)]"
                    href={`/jobs/employer/${employer.slug}`}
                  >
                    {employer.label}
                  </Link>
                  <span className="text-foreground">{employer.count}</span>
                </li>
              ))}
          </ol>
        </section>

        <section>
          <h2 className="text-[26px] font-medium text-foreground">
            Manufacturing, technology, and healthcare lead
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {publication.sectorCollections.slice(0, 6).map((sector) => (
              <Link
                key={sector.slug}
                href={`/jobs/sector/${sector.slug}`}
                className="focus-blue border border-[var(--bp-border)] bg-[var(--bp-surface)] p-5 hover:border-[var(--bp-signal-active)]"
              >
                <span className="block text-[24px] font-semibold text-foreground">
                  {sector.count}
                </span>
                <span className="mt-1 block text-[12px] text-foreground-secondary">
                  {formatPublicJobValue(sector.label)}
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-[26px] font-medium text-foreground">
            Published details are incomplete
          </h2>
          <p className="mt-4">
            Pay appeared in {publication.payCount} listings (
            {percentage(publication.payCount)}). Work mode was known for{" "}
            {publication.knownWorkMode} ({percentage(publication.knownWorkMode)}
            ), and employment type was known for{" "}
            {publication.knownEmploymentType} (
            {percentage(publication.knownEmploymentType)}). Buffalo Projects
            leaves the rest unknown instead of estimating.
          </p>
        </section>

        <section className="border-t border-border pt-8">
          <h2 className="text-[22px] font-medium text-foreground">
            Method and reuse
          </h2>
          <p className="mt-4">
            Counts come from the published Buffalo Projects snapshot generated{" "}
            {published}. Listings can change after checking, sources can fail,
            and this is not a complete census. Cite this report and link to the
            original page so readers can see the current methodology and
            caveats.
          </p>
          <p className="mt-5">
            Read the{" "}
            <Link
              className="focus-blue text-foreground underline underline-offset-4"
              href="/methodology/jobs-and-events"
            >
              full jobs and events methodology
            </Link>{" "}
            or search the{" "}
            <Link
              className="focus-blue text-foreground underline underline-offset-4"
              href="/jobs"
            >
              current jobs ledger
            </Link>
            .
          </p>
        </section>
      </div>
    </article>
  );
}
