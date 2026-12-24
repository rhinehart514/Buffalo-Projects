import { directEmployersStatus } from "./collectors/directEmployers";
import { JOB_DECISION_GATES } from "./decisionGates";
import type { PublishedJob } from "./schema";

import type { LivenessStrikes } from "@/changes/firstSeen";
import {
  CollectorError,
  fetchTextWithStatus,
} from "@/lib/http/collectionTransport";
import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";
import { jobKey } from "@/publicData/jobIds";
import type { ExtractionCache } from "@/services/groundedExtraction";
import {
  decide,
  emptyJevStats,
  gate,
  mapLimited,
  noul,
  NoulAnswerSchema,
  type JevRunner,
  type JevStats,
} from "@/services/jev";
import { htmlToText } from "@/services/pageText";

/**
 * Jobs from sources that are not an employer's own inventory (the 43North
 * board, single JSON-LD pages) never leave by absence, so each run checks
 * the posting itself. A 404/410, or a redirect up to a careers listing, is a
 * dead signal; otherwise Jev reads the page and says whether it still takes
 * applications. A job leaves after two dead signals in a row.
 */

/** Strikes that remove a job. */
export const LIVENESS_STRIKES_TO_REMOVE = 2;
/** Enough of a posting page to find its "no longer accepting" notice. */
const PAGE_TEXT_LIMIT = 6_000;
/** Less than this is a page that renders in the browser: nothing to read. */
const MIN_PAGE_TEXT = 200;
const FETCH_CONCURRENCY = 4;

export type LivenessSignal = "dead" | "alive" | "unsure" | "unchecked";

export type LivenessEvidence =
  | "http-404"
  | "http-410"
  | "redirected-to-listing"
  | "description-gone"
  | "page-closed"
  | "page-open"
  | "page-unsure"
  | "unreachable"
  | "no-page-text"
  | "no-verdict"
  | "verdict-failed";

export interface LivenessCheck {
  key: string;
  sourceId: string;
  title: string | null;
  url: string | null;
  signal: LivenessSignal;
  evidence: LivenessEvidence;
  /** Jev's probability the posting still takes applications. */
  probability: number | null;
}

export interface LivenessReport {
  checked: number;
  signals: Record<LivenessSignal, number>;
  /** Jobs with a dead signal this run, with their strike count. */
  struck: Array<LivenessCheck & { strikes: number }>;
  /** Jobs that reached the strike limit and left the snapshot. */
  removed: string[];
  /** Between the gate's reject and accept: kept, listed for a person. */
  unsure: LivenessCheck[];
  stats: JevStats;
}

const ACCEPTING_QUESTION = noul(
  "Is this job posting still accepting applications? A page that says the position is filled, closed, expired, no longer available, or cannot be found is not accepting applications.",
  {
    true: "Still accepting applications",
    false: "Closed, filled, or no longer available",
  },
);

export function acceptingApplicationsRequest(
  job: PublishedJob,
  pageText: string,
) {
  return {
    state: {
      posting: { title: job.title, employer: job.employer },
      page: pageText,
    },
    questions: { accepting: ACCEPTING_QUESTION },
  };
}

/**
 * True when the posting URL redirected to its site's root, an ancestor path
 * (a careers or jobs listing), or an error page: the posting is gone.
 */
export function redirectedToListing(
  requested: string,
  answered: string,
): boolean {
  const from = new URL(requested);
  const to = new URL(answered);
  if (to.searchParams.has("error")) {
    return true;
  }
  const trim = (path: string) => path.replace(/\/+$/, "");
  const fromPath = trim(from.pathname);
  const toPath = trim(to.pathname);
  return (
    toPath !== fromPath && (toPath === "" || fromPath.startsWith(`${toPath}/`))
  );
}

interface LivenessOptions {
  run: JevRunner | null;
  cache?: ExtractionCache;
  stats: JevStats;
  fetch: CollectorFetchOptions;
}

function checkResult(
  job: PublishedJob,
  signal: LivenessSignal,
  evidence: LivenessEvidence,
  probability: number | null = null,
): LivenessCheck {
  return {
    key: jobKey(job),
    sourceId: job.sourceId,
    title: job.title,
    url: job.applicationUrl ?? job.url,
    signal,
    evidence,
    probability,
  };
}

async function checkJob(
  job: PublishedJob,
  options: LivenessOptions,
): Promise<LivenessCheck> {
  const url = job.applicationUrl ?? job.url;
  if (!url) {
    return checkResult(job, "unchecked", "unreachable");
  }
  let page: { text: string; url: string };
  try {
    const status = await directEmployersStatus(
      url,
      job.externalId,
      options.fetch,
    );
    if (status === "open") {
      return checkResult(job, "alive", "page-open");
    }
    if (status === "closed") {
      return checkResult(job, "dead", "page-closed");
    }
    if (status === "unknown") {
      return checkResult(job, "unchecked", "no-verdict");
    }
    page = await fetchTextWithStatus(url, {
      ...options.fetch,
      allowedHosts: [new URL(url).hostname],
      allowedHostRelation: "exact",
      headers: { Accept: "text/html, application/xhtml+xml" },
    });
  } catch (error) {
    if (error instanceof CollectorError && error.code === "http") {
      if (error.status === 404) {
        return checkResult(job, "dead", "http-404");
      }
      if (error.status === 410) {
        return checkResult(job, "dead", "http-410");
      }
    }
    // Timeouts, 5xx, 429s, and redirects to another host prove nothing.
    return checkResult(job, "unchecked", "unreachable");
  }
  if (redirectedToListing(url, page.url)) {
    return checkResult(job, "dead", "redirected-to-listing");
  }
  const text = htmlToText(page.text).slice(0, PAGE_TEXT_LIMIT);
  if (text.length < MIN_PAGE_TEXT) {
    return checkResult(job, "unchecked", "no-page-text");
  }
  try {
    // The request carries the page text, so an unchanged page is a cache hit.
    const answers = await decide(acceptingApplicationsRequest(job, text), {
      run: options.run,
      cache: options.cache,
      stats: options.stats,
    });
    if (answers === null) {
      return checkResult(job, "unchecked", "no-verdict");
    }
    const probability = NoulAnswerSchema.parse(answers.accepting).noul;
    switch (gate(probability, JOB_DECISION_GATES.acceptingApplications)) {
      case "accept":
        return checkResult(job, "alive", "page-open", probability);
      case "reject":
        return checkResult(job, "dead", "page-closed", probability);
      case "unsure":
        return checkResult(job, "unsure", "page-unsure", probability);
    }
  } catch {
    return checkResult(job, "unchecked", "verdict-failed");
  }
}

/**
 * Checks each posting unless an earlier source observation already established
 * its liveness this run.
 */
export async function checkJobLiveness(
  jobs: readonly PublishedJob[],
  options: {
    run: JevRunner | null;
    cache?: ExtractionCache;
    fetch?: CollectorFetchOptions;
    observations?: ReadonlyMap<
      string,
      Pick<LivenessCheck, "signal" | "evidence">
    >;
  },
): Promise<{ checks: LivenessCheck[]; stats: JevStats }> {
  const stats = emptyJevStats();
  const checks = await mapLimited(jobs, FETCH_CONCURRENCY, (job) => {
    const observation = options.observations?.get(jobKey(job));
    return observation
      ? Promise.resolve(
          checkResult(job, observation.signal, observation.evidence),
        )
      : checkJob(job, {
          run: options.run,
          cache: options.cache,
          stats,
          fetch: options.fetch ?? {},
        });
  });
  return { checks, stats };
}

/**
 * Folds this run's checks into the strike ledger. A dead signal adds a
 * strike, a page that is open clears them, and an inconclusive check leaves
 * them as they were. Strikes are kept only for jobs still published.
 */
export function advanceLivenessStrikes(
  previous: LivenessStrikes,
  checks: readonly LivenessCheck[],
  published: ReadonlySet<string>,
  at: string,
  stats: JevStats,
): { strikes: LivenessStrikes; report: LivenessReport; dead: Set<string> } {
  const next = new Map(
    Object.entries(previous).filter(([key]) => published.has(key)),
  );
  const report: LivenessReport = {
    checked: checks.length,
    signals: { dead: 0, alive: 0, unsure: 0, unchecked: 0 },
    struck: [],
    removed: [],
    unsure: [],
    stats,
  };
  const dead = new Set<string>();
  for (const check of checks) {
    report.signals[check.signal] += 1;
    if (check.signal === "alive") {
      next.delete(check.key);
    } else if (check.signal === "unsure") {
      report.unsure.push(check);
    } else if (check.signal === "dead") {
      const strikes = (previous[check.key]?.strikes ?? 0) + 1;
      report.struck.push({ ...check, strikes });
      if (strikes >= LIVENESS_STRIKES_TO_REMOVE) {
        dead.add(check.key);
        report.removed.push(check.key);
        next.delete(check.key);
      } else {
        next.set(check.key, {
          strikes,
          lastStrikeAt: at,
          evidence: check.evidence,
        });
      }
    }
  }
  return {
    strikes: Object.fromEntries(
      [...next].sort(([left], [right]) => left.localeCompare(right)),
    ),
    report,
    dead,
  };
}
