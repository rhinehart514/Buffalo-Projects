import Link from "next/link";

import {
  SOURCE_SCORECARD_PATH,
  type SourceAudit,
  type SourceScorecard,
} from "@/reports/sourceScorecard";
import { formatBuffaloDate } from "@/time/buffaloDate";

const SHARE_COLUMNS = [
  ["pay", "Pay"],
  ["workMode", "Work mode"],
  ["employmentType", "Type"],
  ["postedDate", "Posted date"],
] as const;

function percent(value: number | null): string {
  return value === null ? "—" : `${Math.round(value * 100)}%`;
}

function shortDay(isoDate: string): string {
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function auditText(audit: SourceAudit): string {
  switch (audit.status) {
    case "audited":
      return audit.verified === 0
        ? `${shortDay(audit.checkedOn)}: could not be read`
        : `${shortDay(audit.checkedOn)}: ${audit.withError} of ${audit.verified} wrong`;
    case "sampled-totals-only":
      return `${shortDay(audit.checkedOn)}: totals only`;
    case "not-yet-audited":
      return "Not yet audited";
  }
}

/**
 * Per-source completeness and audit status: the same rows as
 * GET /api/jobs/sources, for people who read the page instead.
 */
export function SourceQualityTable({
  scorecard,
}: {
  scorecard: SourceScorecard;
}) {
  const { corpus } = scorecard;
  return (
    <section aria-labelledby="source-quality">
      <h2
        id="source-quality"
        className="scroll-mt-24 text-[20px] font-semibold tracking-[-0.02em] text-[var(--bp-text)]"
      >
        Quality by source
      </h2>
      <p className="mt-1 text-[13px] leading-5 text-[var(--bp-text-muted)]">
        The share of each career site’s postings that state pay, work mode,
        employment type, and a posted date, and what the weekly accuracy check
        last found. A check samples one or two postings per source, so a
        source’s result is a flag, not a rate. The first check, by hand, kept
        totals only, not results by source.{" "}
        {corpus.sourcesNotYetAudited > 0
          ? `${corpus.sourcesNotYetAudited} of ${corpus.sources} sources, with ${percent(corpus.postingsFromSourcesNotYetAudited)} of postings, were added after the last check and are not yet audited.`
          : "Every source has been sampled at least once."}
      </p>
      <p className="mt-3 text-[12px] text-[var(--bp-text-muted)] sm:hidden">
        Scroll the table sideways for every column.
      </p>
      <div
        className="mt-2 max-w-full overflow-x-auto rounded-xl border border-[var(--bp-border)] bg-[var(--bp-surface)] sm:mt-4"
        role="region"
        aria-label="Source quality table"
      >
        <table className="w-full min-w-[640px] border-collapse text-[13px] leading-5">
          <caption className="sr-only">
            Completeness and accuracy check status for each job source
          </caption>
          <thead>
            <tr className="border-b border-[var(--bp-border)] text-left font-mono text-[11px] text-[var(--bp-text-muted)]">
              <th scope="col" className="px-3 py-2 font-normal">
                Source
              </th>
              <th scope="col" className="px-3 py-2 text-right font-normal">
                Postings
              </th>
              {SHARE_COLUMNS.map(([field, label]) => (
                <th
                  key={field}
                  scope="col"
                  className="px-3 py-2 text-right font-normal"
                >
                  {label}
                </th>
              ))}
              <th scope="col" className="px-3 py-2 font-normal">
                Last check
              </th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-[var(--bp-border)] font-medium text-[var(--bp-text)]">
              <th scope="row" className="px-3 py-2 text-left font-medium">
                All sources
              </th>
              <td className="px-3 py-2 text-right tabular-nums">
                {corpus.postings.toLocaleString("en-US")}
              </td>
              {SHARE_COLUMNS.map(([field]) => (
                <td key={field} className="px-3 py-2 text-right tabular-nums">
                  {percent(corpus.stated[field])}
                </td>
              ))}
              <td className="whitespace-nowrap px-3 py-2">
                {corpus.latestAudit
                  ? `${shortDay(corpus.latestAudit.checkedOn)}: ${percent(corpus.latestAudit.errorRate)} had an error`
                  : "No check yet"}
              </td>
            </tr>
            {scorecard.sources.map((source) => (
              <tr
                key={source.sourceId}
                className="border-b border-[var(--bp-border-soft)] last:border-b-0"
              >
                <th
                  scope="row"
                  className="min-w-[12rem] px-3 py-2 text-left font-normal text-[var(--bp-text)]"
                >
                  {source.organization ?? source.sourceId}
                </th>
                <td className="px-3 py-2 text-right tabular-nums text-[var(--bp-text)]">
                  {source.postings.toLocaleString("en-US")}
                </td>
                {SHARE_COLUMNS.map(([field]) => (
                  <td
                    key={field}
                    className="px-3 py-2 text-right tabular-nums text-[var(--bp-text-muted)]"
                  >
                    {percent(source.stated[field])}
                  </td>
                ))}
                <td className="whitespace-nowrap px-3 py-2 text-[var(--bp-text-muted)]">
                  {auditText(source.audit)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[12px] leading-5 text-[var(--bp-text-muted)]">
        From the snapshot of {formatBuffaloDate(scorecard.snapshotGeneratedAt)}.
        Pay counts only pay the employer states, never an estimate. As JSON:{" "}
        <a
          className="font-mono underline underline-offset-4"
          href={SOURCE_SCORECARD_PATH}
        >
          {SOURCE_SCORECARD_PATH}
        </a>
        . How the check works:{" "}
        <Link
          className="underline underline-offset-4"
          href="/methodology/jobs-and-events#accuracy"
        >
          accuracy log
        </Link>
        .
      </p>
    </section>
  );
}
