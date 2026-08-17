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
    <main className="bp-system min-h-screen bg-[#f7f6f2] text-foreground">
      <header className="border-b border-black/10 bg-[radial-gradient(circle_at_15%_0%,rgba(18,103,245,.08),transparent_30rem)]">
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
        <ol className="m-0 grid list-none gap-2 py-4" aria-label={title}>
          {orderedJobs.map((job) => {
            const applyAt = applicationUrl(job);
            return (
              <li
                key={jobPath(job)}
                className="grid gap-3 rounded-2xl border border-black/10 bg-white/80 px-5 py-4 shadow-[0_8px_26px_rgba(20,30,50,.04)] sm:grid-cols-[minmax(0,1.5fr)_minmax(160px,0.7fr)_auto] sm:items-center sm:gap-6"
              >
                <div className="min-w-0">
                  <Link
                    href={jobPath(job)}
                    className="focus-blue text-[14px] font-medium text-foreground underline decoration-transparent underline-offset-4 hover:text-[#1267f5] hover:decoration-[#1267f5]"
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
                    className="focus-blue inline-flex min-h-10 items-center justify-center rounded-full bg-[#1267f5] px-4 text-[11px] font-semibold text-white shadow-[0_8px_18px_rgba(18,103,245,.18)] hover:bg-[#075ee9]"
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
            className="focus-blue inline-flex min-h-11 items-center rounded-full border border-black/10 bg-white px-5 text-[12px] text-foreground hover:border-[#1267f5] hover:text-[#1267f5]"
          >
            Browse all Buffalo and WNY jobs
          </Link>
        </div>
      </section>
    </main>
  );
}
