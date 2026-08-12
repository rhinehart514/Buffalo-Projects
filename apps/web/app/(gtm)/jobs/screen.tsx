"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { AnimatedJobCount } from "./AnimatedJobCount";
import { BuffaloApplyInstall } from "./BuffaloApplyInstall";
import { JobsFilterBar, JobsHeroCount } from "./JobsDiscoveryControls";
import { formatCheckedDate, JobsLedgerRow } from "./JobsLedgerRow";
import type { JobsCoverage, JobsLedgerItem } from "./types";

const INITIAL_LIMIT = 24;
const LOAD_MORE_COUNT = 24;

function matchesJob(
  job: JobsLedgerItem,
  query: string,
  sector: string,
  kind: string,
): boolean {
  if (sector !== "all" && job.sector !== sector) {
    return false;
  }
  if (kind !== "all" && job.opportunityKind !== kind) {
    return false;
  }
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return true;
  }
  return [
    job.title,
    job.employer,
    job.sourceName,
    job.location,
    job.pay,
    job.sector,
    job.opportunityKind,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .includes(needle);
}

function CoverageNote({ coverage }: { coverage: JobsCoverage }) {
  return (
    <div className="border-y border-border py-3 text-[11px] leading-5 text-foreground-secondary">
      <p>
        {coverage.sourceReportedPostingCount} unique openings from 43North ·{" "}
        {coverage.seedPostingCount} checked employer and public listings ·
        snapshot {formatCheckedDate(coverage.readAt)}
      </p>
      <p className="text-foreground">
        First coverage release. Not every WNY job yet. We are adding sources now
        toward every job across Buffalo and Western New York in one place.
      </p>
      <p>
        43North status is reported by its board; the linked application source
        is the final authority.
      </p>
    </div>
  );
}

export function JobsScreen({
  jobs,
  coverage,
}: {
  jobs: readonly JobsLedgerItem[];
  coverage: JobsCoverage;
}) {
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("all");
  const [kind, setKind] = useState("all");
  const [displayLimit, setDisplayLimit] = useState(INITIAL_LIMIT);

  const sectors = useMemo(
    () => [...new Set(jobs.map((job) => job.sector))].sort(),
    [jobs],
  );
  const kinds = useMemo(
    () => [...new Set(jobs.map((job) => job.opportunityKind))].sort(),
    [jobs],
  );
  const filteredJobs = useMemo(
    () => jobs.filter((job) => matchesJob(job, query, sector, kind)),
    [jobs, kind, query, sector],
  );
  const visibleJobs = filteredJobs.slice(0, displayLimit);
  const asOf = coverage.readAt.slice(0, 10);
  const filtersActive =
    Boolean(query.trim()) || sector !== "all" || kind !== "all";

  useEffect(() => {
    setDisplayLimit(INITIAL_LIMIT);
  }, [kind, query, sector]);

  function clearFilters() {
    setQuery("");
    setSector("all");
    setKind("all");
  }

  return (
    <main className="min-h-screen bg-black text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto w-full max-w-[1320px] px-5 pb-5 pt-5 sm:px-8 sm:pb-9 sm:pt-8">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-tertiary">
            <span>Buffalo Projects / Jobs</span>
            <span>Free to use · {formatCheckedDate(asOf)}</span>
          </div>
          <div className="mt-6 grid gap-7 lg:mt-9 lg:grid-cols-[minmax(0,1fr)_minmax(300px,0.46fr)] lg:items-end lg:gap-16">
            <div>
              <h1 className="max-w-[780px] text-[38px] font-semibold leading-[0.98] tracking-[-0.045em] text-foreground sm:text-[56px]">
                Find work across Buffalo.
              </h1>
              <p className="mt-4 max-w-[650px] text-[14px] leading-6 text-foreground-secondary sm:text-[15px]">
                Openings from startups, major employers, public agencies,
                schools, and programs across Buffalo and WNY. More sources are
                being added now.
              </p>
            </div>
            <JobsHeroCount
              matchingCount={filteredJobs.length}
              totalCount={jobs.length}
              filtersActive={filtersActive}
              asOf={asOf}
            />
          </div>
        </div>
      </header>

      <JobsFilterBar
        jobs={jobs}
        sectors={sectors}
        kinds={kinds}
        query={query}
        sector={sector}
        kind={kind}
        filtersActive={filtersActive}
        onQueryChange={setQuery}
        onSectorChange={setSector}
        onKindChange={setKind}
        onClear={clearFilters}
      />

      <BuffaloApplyInstall />

      <section
        className="mx-auto w-full max-w-[1320px] px-5 pb-16 sm:px-8"
        aria-labelledby="jobs-ledger-title"
      >
        <CoverageNote coverage={coverage} />
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border py-5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary">
              Employment ledger
            </p>
            <h2
              id="jobs-ledger-title"
              className="mt-2 text-[22px] font-medium tracking-[-0.02em] text-foreground"
            >
              {filtersActive ? "Matching openings" : "All openings"}
            </h2>
          </div>
          <p
            className="text-[11px] text-foreground-tertiary"
            aria-label={`Showing ${visibleJobs.length.toLocaleString("en-US")} of ${filteredJobs.length.toLocaleString("en-US")} openings`}
          >
            Showing <AnimatedJobCount value={visibleJobs.length} /> of{" "}
            <AnimatedJobCount value={filteredJobs.length} /> · stable source
            order
          </p>
        </div>

        {visibleJobs.length > 0 ? (
          <ol aria-label="Job openings" className="m-0 list-none p-0">
            <li className="hidden border-b border-border py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary md:grid md:grid-cols-[minmax(0,2.15fr)_minmax(150px,0.9fr)_minmax(148px,0.82fr)_minmax(170px,0.92fr)_auto] md:gap-5">
              <span>Opening</span>
              <span>Pay</span>
              <span>Deadline</span>
              <span>Source / checked</span>
              <span className="sr-only">Apply</span>
            </li>
            {visibleJobs.map((job) => (
              <JobsLedgerRow key={job.id} job={job} asOf={asOf} />
            ))}
          </ol>
        ) : (
          <div className="border-b border-border py-14">
            <p className="text-[15px] text-foreground">
              No openings match these filters.
            </p>
            <p className="mt-2 text-[12px] text-foreground-secondary">
              Clear a filter or search for a broader title, employer, place, or
              pay field.
            </p>
            {filtersActive ? (
              <button
                type="button"
                onClick={clearFilters}
                className="focus-blue mt-4 min-h-11 text-[12px] text-foreground underline decoration-border underline-offset-4 hover:text-blue-300 hover:decoration-blue-300"
              >
                Clear filters
              </button>
            ) : null}
          </div>
        )}

        {visibleJobs.length < filteredJobs.length ? (
          <div className="flex justify-center border-b border-border py-6">
            <button
              type="button"
              onClick={() =>
                setDisplayLimit((limit) => limit + LOAD_MORE_COUNT)
              }
              className="focus-blue min-h-11 px-4 text-[12px] font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:text-blue-300 hover:decoration-blue-300"
            >
              Load{" "}
              {Math.min(
                LOAD_MORE_COUNT,
                filteredJobs.length - visibleJobs.length,
              )}{" "}
              more openings
            </button>
          </div>
        ) : null}

        <footer className="border-b border-border py-6 text-[11px] leading-5 text-foreground-secondary">
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-8">
            <p>
              Free to use. No promoted ranking. Apply at the source. Every
              opening credits its source.
            </p>
            <p className="sm:text-right">
              Facts stay tied to the published listing: pay and closing dates
              may be missing, and the source remains the final authority.
            </p>
          </div>
          <div className="mt-5 flex flex-col gap-2 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-foreground">
              Hiring for a Buffalo-area business?
            </p>
            <Link
              href="/jobs/hiring-beta"
              className="focus-blue inline-flex min-h-11 items-center text-foreground underline decoration-border underline-offset-4 hover:text-blue-300 hover:decoration-blue-300"
            >
              Request the private hiring MCP beta
            </Link>
          </div>
        </footer>
      </section>
    </main>
  );
}
