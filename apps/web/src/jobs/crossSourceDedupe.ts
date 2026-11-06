import { JOB_DECISION_GATES } from "./decisionGates";
import type { PublishedJob } from "./schema";
import { FORTY_THREE_NORTH_SOURCE_ID } from "./sourceRegistry";

import {
  candidatePairs,
  overlapCoefficient,
  tokenSet,
} from "@/services/candidatePairs";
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

/**
 * The 43North board republishes openings from its portfolio companies, some
 * of which the employer's own hiring system also supplies under a different
 * URL. Deterministic blocking proposes pairs; Jev decides whether each pair
 * is one posting; the employer's record survives a merge.
 */

/** Words that say nothing about which employer a listing belongs to. */
const EMPLOYER_STOPWORDS = [
  "inc",
  "llc",
  "ltd",
  "co",
  "corp",
  "corporation",
  "company",
  "companies",
  "group",
  "holdings",
  "usa",
  "us",
  "ny",
];

function employerTokens(job: PublishedJob): Set<string> {
  return tokenSet(job.employer ?? "", EMPLOYER_STOPWORDS);
}

function isBoard(job: PublishedJob): boolean {
  return job.sourceId === FORTY_THREE_NORTH_SOURCE_ID;
}

/**
 * Board/employer pairs whose employer names share their first significant
 * word and most of their tokens, and whose titles mostly overlap.
 */
export function jobCandidatePairs(jobs: readonly PublishedJob[]) {
  return candidatePairs(jobs, {
    block: (job) => [...employerTokens(job)][0] ?? null,
    source: (job) => job.sourceId,
    tokens: (job) => tokenSet(job.title ?? ""),
    minScore: 0.75,
    minShared: 1,
    compatible: (left, right) =>
      isBoard(left) !== isBoard(right) &&
      overlapCoefficient(employerTokens(left), employerTokens(right)).score >=
        0.5,
  });
}

const SAME_POSTING_QUESTION = noul(
  "Are listings A and B the same job opening at the same employer, reposted by a job board? Two different openings with similar titles, levels, or locations are not the same.",
  {
    true: "One opening listed twice",
    false: "Two different openings",
  },
);

function listing(job: PublishedJob) {
  return {
    title: job.title,
    employer: job.employer,
    listedBy: job.source.organization,
    location: job.location.display,
    workMode: job.workMode,
    employmentType: job.employmentType,
    postedAt: job.postedAt,
    applicationUrl: job.applicationUrl,
  };
}

export function samePostingRequest(
  board: PublishedJob,
  employer: PublishedJob,
) {
  return {
    state: { A: listing(employer), B: listing(board) },
    questions: { same: SAME_POSTING_QUESTION },
  };
}

export interface JobPairVerdict {
  /** The employer's own record: the one kept on a merge. */
  kept: { id: string | null; sourceId: string; title: string | null };
  /** The 43North copy. */
  dropped: { id: string | null; sourceId: string; title: string | null };
  titleOverlap: number;
  probability: number;
}

export interface JobDedupeReport {
  candidatePairs: number;
  /** Pairs with no verdict: no runner and no cached answer. */
  pending: number;
  failed: number;
  merged: JobPairVerdict[];
  /** Between the gate's reject and accept: listed for a person, both kept. */
  unsure: JobPairVerdict[];
  judgedDifferent: number;
  stats: JevStats;
}

/**
 * Drops each 43North listing Jev judges to be the same posting as an
 * employer-sourced one, past the samePosting gate. Everything else is kept.
 */
export async function dedupeCrossSourceJobs(
  jobs: readonly PublishedJob[],
  options: { run: JevRunner | null; cache?: ExtractionCache },
): Promise<{ jobs: PublishedJob[]; report: JobDedupeReport }> {
  const pairs = jobCandidatePairs(jobs);
  const stats = emptyJevStats();
  const report: JobDedupeReport = {
    candidatePairs: pairs.length,
    pending: 0,
    failed: 0,
    merged: [],
    unsure: [],
    judgedDifferent: 0,
    stats,
  };
  const verdicts = await mapLimited(pairs, 20, async (pair) => {
    const [board, employer] = isBoard(pair.left)
      ? [pair.left, pair.right]
      : [pair.right, pair.left];
    try {
      const answers = await decide(samePostingRequest(board, employer), {
        run: options.run,
        cache: options.cache,
        stats,
      });
      return {
        board,
        employer,
        score: pair.score,
        failed: false,
        probability:
          answers === null ? null : NoulAnswerSchema.parse(answers.same).noul,
      };
    } catch {
      return {
        board,
        employer,
        score: pair.score,
        failed: true,
        probability: null,
      };
    }
  });

  const dropped = new Set<PublishedJob>();
  for (const verdict of verdicts) {
    if (verdict.failed) {
      report.failed += 1;
      continue;
    }
    if (verdict.probability === null) {
      report.pending += 1;
      continue;
    }
    const summary: JobPairVerdict = {
      kept: {
        id: verdict.employer.id,
        sourceId: verdict.employer.sourceId,
        title: verdict.employer.title,
      },
      dropped: {
        id: verdict.board.id,
        sourceId: verdict.board.sourceId,
        title: verdict.board.title,
      },
      titleOverlap: Math.round(verdict.score * 100) / 100,
      probability: verdict.probability,
    };
    const outcome = gate(verdict.probability, JOB_DECISION_GATES.samePosting);
    if (outcome === "accept" && !dropped.has(verdict.board)) {
      dropped.add(verdict.board);
      report.merged.push(summary);
    } else if (outcome === "unsure") {
      report.unsure.push(summary);
    } else if (outcome === "reject") {
      report.judgedDifferent += 1;
    }
  }
  return { jobs: jobs.filter((job) => !dropped.has(job)), report };
}
