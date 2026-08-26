import type { Metadata } from "next";
import Link from "next/link";

import {
  EMPLOYER_COLLECTIONS,
  formatJobValue,
  PUBLIC_JOBS,
  SECTOR_COLLECTIONS,
} from "@/jobs/publicIndex";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

const SITE_URL = "https://buffaloprojects.com";
const REPORT_URL = `${SITE_URL}/reports/buffalo-jobs-august-2026`;
const payCount = PUBLIC_JOBS.filter((job) => job.compensation).length;
const knownWorkMode = PUBLIC_JOBS.filter(
  (job) => job.workMode !== "unknown",
).length;
const knownEmploymentType = PUBLIC_JOBS.filter(
  (job) => job.employmentType !== "unknown",
).length;
const sourceCount = new Set(PUBLIC_JOBS.map((job) => job.sourceId)).size;

export const metadata: Metadata = {
  title: { absolute: "Buffalo and WNY jobs snapshot — August 2026" },
  description: `An original, source-attributed analysis of ${PUBLIC_JOBS.length} current openings across Buffalo and Western New York, including employer concentration and data coverage.`,
  alternates: { canonical: REPORT_URL },
  openGraph: {
    title: "Buffalo and WNY jobs snapshot — August 2026",
    description: `${PUBLIC_JOBS.length} current openings across ${EMPLOYER_COLLECTIONS.length} employers and ${sourceCount} source inventories.`,
    url: REPORT_URL,
    type: "article",
  },
};

function percentage(value: number): string {
  return `${((value / PUBLIC_JOBS.length) * 100).toFixed(1)}%`;
}

export default function BuffaloJobsReport() {
  const published = new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt));
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: "Buffalo and WNY jobs snapshot — August 2026",
        datePublished: "2026-08-14",
        dateModified: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
        url: REPORT_URL,
        author: { "@id": `${SITE_URL}/#organization` },
      },
      {
        "@type": "Dataset",
        name: "Buffalo and Western New York current job openings, August 2026",
        description: `${PUBLIC_JOBS.length} source-attributed current openings from ${sourceCount} source inventories.`,
        dateModified: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
        creator: { "@id": `${SITE_URL}/#organization` },
        distribution: {
          "@type": "DataDownload",
          encodingFormat: "text/csv",
          contentUrl: `${SITE_URL}/reports/buffalo-jobs-august-2026.csv`,
        },
      },
    ],
  };

  return (
    <article className="bp-system mx-auto w-full max-w-[1180px] bg-[var(--bp-field)] px-5 pb-20 pt-10 text-[var(--bp-text)] [box-shadow:0_0_0_100vmax_var(--bp-field)] [clip-path:inset(0_-100vmax)] sm:px-8 sm:pb-28 sm:pt-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <header className="border-t-4 border-[var(--bp-signal-active)] pt-8">
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--bp-text-faint)]">
          Original regional analysis / August 2026
        </p>
        <h1 className="mt-5 max-w-[900px] text-[44px] font-semibold leading-[0.96] tracking-[-0.05em] text-[var(--bp-text)] sm:text-[68px]">
          Buffalo and WNY jobs snapshot
        </h1>
        <p className="mt-7 max-w-[68ch] border-l-2 border-[var(--bp-signal-active)] pl-5 text-[18px] leading-8 text-[var(--bp-text)] sm:text-[20px]">
          Buffalo Projects found {PUBLIC_JOBS.length.toLocaleString("en-US")}{" "}
          current openings across {EMPLOYER_COLLECTIONS.length} employers and{" "}
          {sourceCount} credited source inventories in its {published} snapshot.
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
          [PUBLIC_JOBS.length, "current openings"],
          [EMPLOYER_COLLECTIONS.length, "employers"],
          [sourceCount, "source inventories"],
          [percentage(payCount), "with published pay"],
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
            {EMPLOYER_COLLECTIONS.slice(0, 10).map((employer, index) => (
              <li
                key={employer.slug}
                className="grid grid-cols-[40px_1fr_auto] gap-4 border-b border-border py-3"
              >
                <span className="font-mono text-[10px] text-foreground-tertiary">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <Link
                  className="focus-blue text-[var(--bp-text)] underline decoration-transparent underline-offset-4 hover:text-[var(--bp-signal-selected)] hover:decoration-[var(--bp-signal-active)]"
                  href={`/jobs/employer/${employer.slug}`}
                >
                  {employer.label}
                </Link>
                <span className="text-foreground">{employer.jobs.length}</span>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h2 className="text-[26px] font-medium text-foreground">
            Manufacturing, technology, and healthcare lead
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {SECTOR_COLLECTIONS.slice(0, 6).map((sector) => (
              <Link
                key={sector.slug}
                href={`/jobs/sector/${sector.slug}`}
                className="focus-blue border border-[var(--bp-border)] bg-[var(--bp-surface)] p-5 hover:border-[var(--bp-signal-active)]"
              >
                <span className="block text-[24px] font-semibold text-foreground">
                  {sector.jobs.length}
                </span>
                <span className="mt-1 block text-[12px] text-foreground-secondary">
                  {formatJobValue(sector.label)}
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
            Pay appeared in {payCount} listings ({percentage(payCount)}). Work
            mode was known for {knownWorkMode} ({percentage(knownWorkMode)}),
            and employment type was known for {knownEmploymentType} (
            {percentage(knownEmploymentType)}). Buffalo Projects leaves the rest
            unknown instead of estimating.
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
