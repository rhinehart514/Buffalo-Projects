"use client";

import { useMemo } from "react";

import { AnimatedJobCount } from "./AnimatedJobCount";
import { formatCheckedDate, titleCase } from "./JobsLedgerRow";
import type { JobsLedgerItem } from "./types";

import { Input, Select } from "@/components/ui";

function countValues(
  jobs: readonly JobsLedgerItem[],
  readValue: (job: JobsLedgerItem) => string,
): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const job of jobs) {
    const value = readValue(job);
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}

export function JobsHeroCount({
  matchingCount,
  totalCount,
  filtersActive,
  asOf,
}: {
  matchingCount: number;
  totalCount: number;
  filtersActive: boolean;
  asOf: string;
}) {
  return (
    <div className="border-t border-border pt-4 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
      <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary">
        {filtersActive ? "Matching openings" : "Openings indexed"}
      </p>
      <div
        className="mt-1 flex items-baseline gap-2"
        aria-live="polite"
        aria-atomic="true"
        aria-label={`${matchingCount.toLocaleString("en-US")} ${matchingCount === 1 ? "opening" : "openings"} ${filtersActive ? "match" : "available"}`}
      >
        <AnimatedJobCount
          value={matchingCount}
          className="font-mono text-[42px] leading-none tracking-[-0.05em] text-foreground sm:text-[48px]"
        />
        <span className="text-[13px] text-foreground-secondary">
          {matchingCount === 1 ? "opening" : "openings"}
        </span>
      </div>
      <p className="mt-2 text-[11px] leading-5 text-foreground-tertiary">
        {filtersActive
          ? `Filtered from ${totalCount.toLocaleString("en-US")} checked listings.`
          : `Checked ${formatCheckedDate(asOf)}.`}
      </p>
    </div>
  );
}

export function JobsFilterBar({
  jobs,
  sectors,
  kinds,
  query,
  sector,
  kind,
  filtersActive,
  onQueryChange,
  onSectorChange,
  onKindChange,
  onClear,
}: {
  jobs: readonly JobsLedgerItem[];
  sectors: readonly string[];
  kinds: readonly string[];
  query: string;
  sector: string;
  kind: string;
  filtersActive: boolean;
  onQueryChange: (value: string) => void;
  onSectorChange: (value: string) => void;
  onKindChange: (value: string) => void;
  onClear: () => void;
}) {
  const sectorCounts = useMemo(
    () => countValues(jobs, (job) => job.sector),
    [jobs],
  );
  const kindCounts = useMemo(
    () => countValues(jobs, (job) => job.opportunityKind),
    [jobs],
  );

  return (
    <section
      aria-label="Search and filter jobs"
      className="mx-auto w-full max-w-[1320px] px-5 py-4 sm:px-8 sm:py-5"
    >
      <div className="grid gap-3 border-b border-border pb-4 md:grid-cols-[minmax(0,1fr)_220px_200px_auto] md:items-end">
        <div>
          <label
            htmlFor="jobs-search"
            className="mb-2 block font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary"
          >
            Search openings
          </label>
          <Input
            id="jobs-search"
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Title, employer, place, or pay"
            className="h-11 rounded-none border-border bg-black px-3 text-[13px] placeholder:text-foreground-tertiary focus-visible:border-blue-400 focus-visible:ring-blue-400/30 sm:h-10"
          />
        </div>
        <div>
          <label
            htmlFor="jobs-sector"
            className="mb-2 block font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary"
          >
            Sector
          </label>
          <Select
            id="jobs-sector"
            aria-label="Sector"
            value={sector}
            onChange={(event) => onSectorChange(event.target.value)}
            className="h-11 rounded-none border-border bg-black px-3 text-[13px] hover:border-foreground-tertiary focus-visible:border-blue-400 focus-visible:ring-blue-400/30 sm:h-10"
          >
            <option value="all">
              All sectors · {jobs.length.toLocaleString("en-US")}
            </option>
            {sectors.map((value) => (
              <option key={value} value={value}>
                {titleCase(value)} ·{" "}
                {(sectorCounts.get(value) ?? 0).toLocaleString("en-US")}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label
            htmlFor="jobs-type"
            className="mb-2 block font-mono text-[10px] uppercase tracking-[0.12em] text-foreground-tertiary"
          >
            Type
          </label>
          <Select
            id="jobs-type"
            aria-label="Type"
            value={kind}
            onChange={(event) => onKindChange(event.target.value)}
            className="h-11 rounded-none border-border bg-black px-3 text-[13px] hover:border-foreground-tertiary focus-visible:border-blue-400 focus-visible:ring-blue-400/30 sm:h-10"
          >
            <option value="all">
              All types · {jobs.length.toLocaleString("en-US")}
            </option>
            {kinds.map((value) => (
              <option key={value} value={value}>
                {titleCase(value)} ·{" "}
                {(kindCounts.get(value) ?? 0).toLocaleString("en-US")}
              </option>
            ))}
          </Select>
        </div>
        {filtersActive ? (
          <button
            type="button"
            onClick={onClear}
            className="focus-blue min-h-10 self-end text-left text-[12px] text-foreground-secondary underline decoration-border underline-offset-4 transition-colors hover:text-blue-300 hover:decoration-blue-300 md:text-right"
          >
            Clear filters
          </button>
        ) : null}
      </div>
    </section>
  );
}
