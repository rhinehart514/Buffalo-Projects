"use client";

import { useEffect, useMemo, useState } from "react";

import type { JobsCoverage, JobsLedgerItem } from "./types";

const INITIAL_LIMIT = 24;
const LOAD_MORE_COUNT = 24;

function titleCase(value: string): string {
  return value
    .replaceAll("_", " ")
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function formatDate(value: string | null): string {
  if (!value) {
    return "No closing date stated";
  }
  const date = new Date(`${value.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatCheckedDate(value: string): string {
  const date = new Date(`${value.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatChecked(value: string, asOf: string): string {
  const formatted = formatCheckedDate(value);
  return value.slice(0, 10) === asOf.slice(0, 10)
    ? `Checked today · ${formatted}`
    : `Checked ${formatted}`;
}

function deadlineText(value: string | null): string {
  return value ? `Deadline ${formatDate(value)}` : "No closing date stated";
}

function sourceDomain(value: string | null): string {
  if (!value) {
    return "Source unavailable";
  }
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
}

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

function OpeningLink({ job }: { job: JobsLedgerItem }) {
  return job.applicationUrl ? (
    <a
      href={job.applicationUrl}
      target="_blank"
      rel="noreferrer"
      className="focus-blue group block min-w-0 text-left"
      aria-label={`Apply for ${job.title} at ${job.sourceName}. Opens in a new tab.`}
    >
      <span className="block truncate text-[13px] font-medium leading-5 text-foreground transition-colors group-hover:text-blue-300 sm:text-[14px]">
        {job.title}
      </span>
      <span className="mt-1 block truncate text-[11px] leading-4 text-foreground-secondary">
        {job.employer}
        {job.location ? ` · ${job.location}` : " · Location not stated"}
      </span>
    </a>
  ) : (
    <div className="min-w-0">
      <span className="block truncate text-[13px] font-medium leading-5 text-foreground sm:text-[14px]">
        {job.title}
      </span>
      <span className="mt-1 block truncate text-[11px] leading-4 text-foreground-secondary">
        {job.employer}
      </span>
    </div>
  );
}

function SourceImage({
  image,
  sourceUrl,
  sourceName,
}: {
  image: JobsLedgerItem["image"];
  sourceUrl: string | null;
  sourceName: string;
}) {
  if (!image || !sourceUrl) {
    return null;
  }
  return (
    <a
      href={sourceUrl}
      target="_blank"
      rel="noreferrer"
      className="focus-blue block size-10 shrink-0 overflow-hidden border border-border bg-black sm:size-11"
      aria-label={`${sourceName} source image. ${image.provenance}. Opens in a new tab.`}
      title={`${image.provenance} · ${image.uncertainty}`}
    >
      <img
        src={image.localPath}
        alt={image.alt}
        loading="lazy"
        decoding="async"
        className="size-full object-contain p-1"
      />
    </a>
  );
}

function LedgerRow({ job, asOf }: { job: JobsLedgerItem; asOf: string }) {
  return (
    <li className="grid gap-4 border-b border-border py-4 md:grid-cols-[minmax(0,2.15fr)_minmax(150px,0.9fr)_minmax(148px,0.82fr)_minmax(170px,0.92fr)_auto] md:items-start md:gap-5">
      <div className="flex min-w-0 gap-3">
        <SourceImage
          image={job.image}
          sourceUrl={job.sourceUrl}
          sourceName={job.sourceName}
        />
        <div className="min-w-0">
          <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary">
            {titleCase(job.opportunityKind)} · {titleCase(job.sector)}
          </span>
          <OpeningLink job={job} />
        </div>
      </div>

      <div className="grid grid-cols-[5.2rem_minmax(0,1fr)] gap-x-3 gap-y-1 md:block">
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary md:hidden">
          Pay
        </span>
        <span className="break-words font-mono text-[12px] leading-5 text-foreground-secondary">
          {job.pay ?? "Not published"}
        </span>
      </div>

      <div className="grid grid-cols-[5.2rem_minmax(0,1fr)] gap-x-3 gap-y-1 md:block">
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary md:hidden">
          Deadline
        </span>
        <span
          className={`text-[12px] leading-5 ${job.deadline ? "text-foreground-secondary" : "text-foreground-tertiary"}`}
        >
          {deadlineText(job.deadline)}
        </span>
      </div>

      <div className="grid grid-cols-[5.2rem_minmax(0,1fr)] gap-x-3 gap-y-1 md:block">
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary md:hidden">
          Source
        </span>
        <span className="min-w-0">
          {job.sourceUrl ? (
            <a
              href={job.sourceUrl}
              target="_blank"
              rel="noreferrer"
              title={sourceDomain(job.sourceUrl)}
              className="focus-blue block truncate text-[12px] text-foreground-secondary underline decoration-border underline-offset-4 transition-colors hover:text-blue-300 hover:decoration-blue-300"
            >
              {job.sourceName}
            </a>
          ) : (
            <span className="text-[12px] text-foreground-tertiary">
              Source unavailable
            </span>
          )}
          <span className="mt-1 block text-[10px] leading-4 text-foreground-tertiary">
            {formatChecked(job.checkedAt, asOf)}
          </span>
        </span>
      </div>

      {job.applicationUrl ? (
        <a
          href={job.applicationUrl}
          target="_blank"
          rel="noreferrer"
          className="focus-blue inline-flex min-h-11 items-center justify-start text-[12px] font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:text-blue-300 hover:decoration-blue-300 md:min-h-0 md:justify-end"
          aria-label={`Apply at source for ${job.title}`}
        >
          Apply at source{" "}
          <span aria-hidden className="ml-1 text-[14px]">
            ↗
          </span>
        </a>
      ) : (
        <span className="text-[11px] text-foreground-tertiary">
          Application link unavailable
        </span>
      )}
    </li>
  );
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
        First coverage release—not every WNY job yet. We are adding sources now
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
                Startup roles from 43North alongside major employers, public
                agencies, schools, and programs across Buffalo and WNY. New
                sources are being added now.
              </p>
            </div>
            <dl className="grid grid-cols-3 gap-x-4 border-t border-border pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary">
                  Current supply
                </dt>
                <dd className="mt-1 font-mono text-[24px] tabular-nums text-foreground">
                  {coverage.activePostingCount}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary">
                  In view
                </dt>
                <dd className="mt-1 font-mono text-[24px] tabular-nums text-foreground">
                  {filteredJobs.length}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary">
                  Checked
                </dt>
                <dd className="mt-1 text-[12px] leading-5 text-foreground-secondary">
                  {formatCheckedDate(asOf)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </header>

      <section
        aria-label="Search and filter jobs"
        className="mx-auto w-full max-w-[1320px] px-5 py-4 sm:px-8 sm:py-5"
      >
        <div className="grid gap-3 border-b border-border pb-4 md:grid-cols-[minmax(0,1fr)_220px_200px_auto] md:items-end">
          <label className="block">
            <span className="mb-2 block font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary">
              Search openings
            </span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Title, employer, place, or pay"
              className="focus-blue h-10 w-full rounded-none border border-border bg-black px-3 text-[13px] text-foreground outline-none placeholder:text-foreground-tertiary"
            />
          </label>
          <label className="block">
            <span className="mb-2 block font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary">
              Sector
            </span>
            <select
              value={sector}
              onChange={(event) => setSector(event.target.value)}
              className="focus-blue h-10 w-full rounded-none border border-border bg-black px-3 text-[13px] text-foreground outline-none"
            >
              <option value="all">All sectors</option>
              {sectors.map((value) => (
                <option key={value} value={value}>
                  {titleCase(value)}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-2 block font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary">
              Opportunity
            </span>
            <select
              value={kind}
              onChange={(event) => setKind(event.target.value)}
              className="focus-blue h-10 w-full rounded-none border border-border bg-black px-3 text-[13px] text-foreground outline-none"
            >
              <option value="all">All kinds</option>
              {kinds.map((value) => (
                <option key={value} value={value}>
                  {titleCase(value)}
                </option>
              ))}
            </select>
          </label>
          {filtersActive ? (
            <button
              type="button"
              onClick={clearFilters}
              className="focus-blue min-h-10 self-end text-left text-[12px] text-foreground-secondary underline decoration-border underline-offset-4 transition-colors hover:text-blue-300 hover:decoration-blue-300 md:text-right"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      </section>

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
              {filteredJobs.length}{" "}
              {filteredJobs.length === 1 ? "opening" : "openings"}
              {filtersActive ? " match" : " available"}
            </h2>
          </div>
          <p className="text-[11px] text-foreground-tertiary">
            Showing {visibleJobs.length} of {filteredJobs.length} · stable
            source order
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
              <LedgerRow key={job.id} job={job} asOf={asOf} />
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

        <footer className="grid gap-2 border-b border-border py-6 text-[11px] leading-5 text-foreground-secondary sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-8">
          <p>
            Free to use. No promoted ranking. Apply at the source. Every opening
            credits its source.
          </p>
          <p className="sm:text-right">
            Facts stay tied to the published listing: pay and closing dates may
            be missing, and the source remains the final authority.
          </p>
        </footer>
      </section>
    </main>
  );
}
