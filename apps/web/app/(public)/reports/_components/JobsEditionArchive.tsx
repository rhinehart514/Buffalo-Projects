import Link from "next/link";

import type { JobsEdition } from "@/reports/jobsEdition";
import {
  JOBS_EDITIONS_PATH,
  jobsEditionPath,
} from "@/reports/jobsEditionPaths";
import { formatBuffaloDate } from "@/time/buffaloDate";

/** Every monthly edition, newest first, linking each month's fixed page. */
export function JobsEditionArchive({
  editions,
  current,
}: {
  editions: readonly JobsEdition[];
  /** The edition on this page, marked instead of linked. */
  current: string;
}) {
  return (
    <section
      className="mt-16 max-w-[72ch] border-t border-border pt-8"
      aria-labelledby="jobs-edition-archive"
    >
      <h2
        id="jobs-edition-archive"
        className="text-[22px] font-medium text-foreground"
      >
        Every edition
      </h2>
      <p className="mt-3 text-[15px] leading-7 text-[var(--bp-text-muted)]">
        A new edition is published early each month from the last snapshot of
        the month before.{" "}
        <Link
          className="focus-blue text-foreground underline underline-offset-4"
          href={JOBS_EDITIONS_PATH}
        >
          The Buffalo jobs report
        </Link>{" "}
        always shows the newest one.
      </p>
      <ol className="mt-6 border-t border-border">
        {editions.map((edition) => (
          <li
            key={edition.edition}
            className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border py-3 text-[15px]"
          >
            {edition.edition === current ? (
              <span className="text-[var(--bp-text)]">
                {edition.monthLabel} (shown above)
              </span>
            ) : (
              <Link
                className="focus-blue text-foreground underline underline-offset-4"
                href={jobsEditionPath(edition.edition)}
              >
                {edition.monthLabel}
              </Link>
            )}
            <span className="text-[13px] tabular-nums text-[var(--bp-text-muted)]">
              {edition.openings.toLocaleString("en-US")} openings, published{" "}
              <time dateTime={edition.publishedOn}>
                {formatBuffaloDate(edition.publishedOn)}
              </time>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
