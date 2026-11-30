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
      className="mt-16 max-w-[72ch] border-t border-line pt-8"
      aria-labelledby="jobs-edition-archive"
    >
      <h2 id="jobs-edition-archive" className="text-title font-medium text-ink">
        Every edition
      </h2>
      <p className="mt-3 text-body leading-body text-ink-2">
        A new edition is published early each month from the last snapshot of
        the month before.{" "}
        <Link
          className="focus-blue text-ink underline underline-offset-4"
          href={JOBS_EDITIONS_PATH}
        >
          The Buffalo jobs report
        </Link>{" "}
        always shows the newest one.
      </p>
      <ol className="mt-6 border-t border-line">
        {editions.map((edition) => (
          <li
            key={edition.edition}
            className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line py-3 text-body"
          >
            {edition.edition === current ? (
              <span className="text-ink">
                {edition.monthLabel} (shown above)
              </span>
            ) : (
              <Link
                className="focus-blue text-ink underline underline-offset-4"
                href={jobsEditionPath(edition.edition)}
              >
                {edition.monthLabel}
              </Link>
            )}
            <span className="text-control tabular-nums text-ink-2">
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
