import "server-only";

import type { PublicJob } from "@/jobs/publicJobSchema";
import type { CompensationPeriod } from "@/jobs/schema";
import { liveOpenJobs, liveOpenJobsSummary } from "@/reports/openJobsDataLive";

export interface PileJob {
  id: string;
  title: string;
  employer: string;
  pay: string;
  place: string;
  listed: string;
}

export interface BuildSeasonLive {
  jobs: number;
  employers: number;
  /** Whole percent of live WNY jobs whose posting states pay. */
  payPostedPercent: number;
  pile: PileJob[];
}

const PERIODS: Partial<Record<CompensationPeriod, string>> = {
  hour: "/hr",
  year: "/yr",
  month: "/mo",
  week: "/wk",
  day: "/day",
};

function money(value: number, period: CompensationPeriod) {
  if (period === "year" && value >= 1000) {
    return `$${Math.round(value / 1000)}k`;
  }
  return `$${value.toFixed(value % 1 === 0 ? 0 : 2)}`;
}

/** "$43.46–$53.19/hr" or "$58k–$72k/yr", from the employer's posted range. */
function payLine(job: PublicJob): string | null {
  const { min, max, period, provenance } = job.compensation;
  if (provenance !== "disclosed" || min === null || min <= 0 || !period) {
    return null;
  }
  const suffix = PERIODS[period];
  if (!suffix) {
    return null;
  }
  const low = money(min, period);
  return max !== null && max > min
    ? `${low}–${money(max, period)}${suffix}`
    : `${low}${suffix}`;
}

function listedLine(firstSeenAt: string | null, asOf: string) {
  if (!firstSeenAt) {
    return "Listed now";
  }
  const days = Math.floor(
    (new Date(asOf).getTime() - new Date(firstSeenAt).getTime()) / 86_400_000,
  );
  if (!Number.isFinite(days) || days <= 0) {
    return "Listed today";
  }
  return days === 1 ? "Listed yesterday" : `Listed ${days} days ago`;
}

/**
 * The live numbers and six real postings for the page: the newest WNY jobs
 * with employer-posted pay, one per employer, so the pile shows range.
 */
export function buildSeasonLive(now: Date = new Date()): BuildSeasonLive {
  const summary = liveOpenJobsSummary(now);
  const seen = new Set<string>();
  const pile: PileJob[] = [];
  const candidates = liveOpenJobs(now)
    .filter((entry) => entry.scope === "wny")
    .map((entry) => entry.job)
    .sort((left, right) =>
      (right.firstSeenAt ?? "").localeCompare(left.firstSeenAt ?? ""),
    );
  for (const job of candidates) {
    const pay = payLine(job);
    // "Integer Holdings (Greatbatch; Clarence/Alden)" reads as "Integer Holdings".
    const employer = job.employer?.replace(/\s*\(.*\)\s*$/, "").trim();
    const title = job.title?.trim();
    // Short, plain titles fit the card; "Anesthetist - FT - Varied Shift" doesn't.
    if (
      !pay ||
      !employer ||
      !title ||
      title.length > 28 ||
      title.includes(" - ")
    ) {
      continue;
    }
    if (seen.has(employer)) {
      continue;
    }
    seen.add(employer);
    pile.push({
      id: job.id ?? `${employer}-${title}`,
      title,
      employer,
      pay,
      place: job.location.display ?? "Western New York",
      listed: listedLine(job.firstSeenAt, summary.asOf),
    });
    if (pile.length === 6) {
      break;
    }
  }
  const { payPosted } = summary.live;
  return {
    jobs: summary.live.wnyJobs,
    employers: summary.live.employers,
    payPostedPercent:
      payPosted.of > 0 ? Math.round((payPosted.count / payPosted.of) * 100) : 0,
    pile,
  };
}
