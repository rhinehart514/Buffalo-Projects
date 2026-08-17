import Link from "next/link";

import {
  applicationUrl,
  employerName,
  formatCompensation,
  jobPath,
  locationName,
} from "@/jobs/publicIndex";
import type { PublishedJob } from "@/jobs/publishedSnapshot";

export function JobCollectionPage({
  eyebrow,
  title,
  description,
  jobs,
}: {
  eyebrow: string;
  title: string;
  description: string;
  jobs: readonly PublishedJob[];
}) {
  const orderedJobs = [...jobs].sort(
    (left, right) =>
      employerName(left).localeCompare(employerName(right)) ||
      (left.title ?? "").localeCompare(right.title ?? ""),
  );

  return (
    <main className="min-h-screen bg-black text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto w-full max-w-[1180px] px-5 py-10 sm:px-8 sm:py-16">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-tertiary">
            {eyebrow}
          </p>
          <h1 className="mt-5 max-w-[850px] text-[38px] font-semibold leading-[0.98] tracking-[-0.045em] text-foreground sm:text-[56px]">
            {title}
          </h1>
          <p className="mt-5 max-w-[720px] text-[14px] leading-6 text-foreground-secondary sm:text-[15px]">
            {description}
          </p>
          <p className="mt-7 font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary">
            {jobs.length.toLocaleString("en-US")} current opening
            {jobs.length === 1 ? "" : "s"}
          </p>
        </div>
      </header>

      <section className="mx-auto w-full max-w-[1180px] px-5 pb-16 sm:px-8">
        <div className="border-b border-border py-4 text-[11px] text-foreground-secondary">
          Buffalo Projects credits the listing source and sends applications
          there. Missing facts stay unknown; the source is final authority.
        </div>
        <ol className="m-0 list-none p-0" aria-label={title}>
          {orderedJobs.map((job) => {
            const applyAt = applicationUrl(job);
            return (
              <li
                key={jobPath(job)}
                className="grid gap-3 border-b border-border py-5 sm:grid-cols-[minmax(0,1.5fr)_minmax(160px,0.7fr)_auto] sm:items-center sm:gap-6"
              >
                <div className="min-w-0">
                  <Link
                    href={jobPath(job)}
                    className="focus-blue text-[14px] font-medium text-foreground underline decoration-transparent underline-offset-4 hover:text-blue-300 hover:decoration-blue-300"
                  >
                    {job.title}
                  </Link>
                  <p className="mt-1 text-[11px] leading-5 text-foreground-secondary">
                    {employerName(job)} · {locationName(job)}
                  </p>
                </div>
                <p className="text-[11px] text-foreground-secondary">
                  {formatCompensation(job)}
                </p>
                {applyAt ? (
                  <a
                    href={applyAt}
                    target="_blank"
                    rel="noreferrer"
                    className="focus-blue inline-flex min-h-11 items-center text-[11px] text-foreground underline decoration-border underline-offset-4 hover:text-blue-300 hover:decoration-blue-300"
                  >
                    Apply at source ↗
                  </a>
                ) : null}
              </li>
            );
          })}
        </ol>
        <div className="py-8">
          <Link
            href="/jobs"
            className="focus-blue inline-flex min-h-11 items-center text-[12px] text-foreground underline decoration-border underline-offset-4 hover:text-blue-300 hover:decoration-blue-300"
          >
            Browse all Buffalo and WNY jobs
          </Link>
        </div>
      </section>
    </main>
  );
}
