import "server-only";

import { cache } from "react";

import {
  jobUnits,
  wageLadder,
  type JobUnits,
  type WageLadder,
} from "./diagramSeries";
import { citationKitPath, composeCitationKit, type CitationKit } from "./kit";

import occupationBenchmarks from "@/data/occupation-benchmarks.json";
import { occupationDaysListed } from "@/jobs/history/jobHistoryLedger";
import { socCode } from "@/jobs/occupations";
import {
  getBuffaloNowProjection,
  type BuffaloNowJob,
} from "@/queries/buffaloNow";
import { summarizePostedPay } from "@/queries/jobRoles";
import {
  OccupationBenchmarksSchema,
  type OccupationBenchmark,
  type OccupationBenchmarks,
} from "@/reports/occupationBenchmarks";

let parsed: OccupationBenchmarks | null = null;

function benchmarks(): OccupationBenchmarks {
  parsed ??= OccupationBenchmarksSchema.parse(occupationBenchmarks);
  return parsed;
}

/**
 * The state occupation a posting's SOC code is counted under. The state
 * reports a few occupations combined (home health aides, 31-1121, sit under
 * 31-1120), so a code with no line of its own falls back to its group.
 */
function stateOccupation(soc: string): string | null {
  const { occupations } = benchmarks();
  if (Object.hasOwn(occupations, soc)) {
    return soc;
  }
  const combined = `${soc.slice(0, 6)}0`;
  return Object.hasOwn(occupations, combined) ? combined : null;
}

// One pass over today's openings, shared by a request's metadata and page.
const openingsByOccupation = cache(() => {
  const projection = getBuffaloNowProjection();
  const groups = new Map<string, BuffaloNowJob[]>();
  let latestCheck: string | undefined;
  for (const job of projection.data.jobs) {
    if (latestCheck === undefined || job.checkedAt > latestCheck) {
      latestCheck = job.checkedAt;
    }
    const code = job.occupation
      ? stateOccupation(job.occupation.socCode)
      : null;
    if (code) {
      const group = groups.get(code);
      if (group) {
        group.push(job);
      } else {
        groups.set(code, [job]);
      }
    }
  }
  return { groups, asOf: latestCheck ?? projection.generatedAt };
});

/** Today's openings per occupation with a kit, so the sitemap can date each kit. */
export function citationOccupationJobs(): ReadonlyMap<
  string,
  readonly BuffaloNowJob[]
> {
  return openingsByOccupation().groups;
}

export interface CitationOccupation {
  readonly socCode: string;
  readonly title: string;
  /** Open postings Buffalo Projects read for it today. */
  readonly openings: number;
  /** The state's figures, for placing it among the others. */
  readonly medianWage: number | null;
  readonly employment: number | null;
}

/** Every occupation a kit exists for, by title. */
export function citationOccupations(): readonly CitationOccupation[] {
  const { groups } = openingsByOccupation();
  return Object.entries(benchmarks().occupations)
    .map(([code, { title, medianWage, employment }]) => ({
      socCode: code,
      title,
      openings: groups.get(code)?.length ?? 0,
      medianWage,
      employment,
    }))
    .sort((left, right) => left.title.localeCompare(right.title));
}

/** Where a posting's SOC occupation is cited; null when the state has no line. */
export function citationKitPathFor(soc: string): string | null {
  const code = stateOccupation(soc);
  return code ? citationKitPath(code) : null;
}

/** The current kit for one SOC occupation; null when the state has no line. */
export function citationKit(code: string): CitationKit | null {
  const published = benchmarks();
  if (!Object.hasOwn(published.occupations, code)) {
    return null;
  }
  const { groups, asOf } = openingsByOccupation();
  const jobs = groups.get(code) ?? [];
  const pay = summarizePostedPay(jobs);
  return composeCitationKit({
    socCode: code,
    benchmark: published.occupations[code]!,
    published,
    postings: {
      asOf,
      openings: jobs.length,
      employers: new Set(jobs.map((job) => job.employer)).size,
      postingsWithPay: pay.reduce((total, entry) => total + entry.postings, 0),
      pay,
      daysListed: occupationDaysListed(
        (onetCode) => stateOccupation(socCode(onetCode)) === code,
      ),
    },
  });
}

export interface CitationDiagrams {
  readonly benchmark: OccupationBenchmark;
  readonly years: { readonly base: number; readonly projected: number };
  readonly jobs: JobUnits | null;
  readonly ladder: WageLadder | null;
}

/** What the state published for one occupation, shaped for its diagrams. */
export function citationDiagrams(code: string): CitationDiagrams | null {
  const published = benchmarks();
  if (!Object.hasOwn(published.occupations, code)) {
    return null;
  }
  const benchmark = published.occupations[code]!;
  return {
    benchmark,
    years: {
      base: published.projections.baseYear,
      projected: published.projections.projectedYear,
    },
    jobs: jobUnits(benchmark),
    ladder: wageLadder(published.occupations, code),
  };
}
