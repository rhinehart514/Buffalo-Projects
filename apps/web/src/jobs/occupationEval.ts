import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";

import { z } from "zod";

import { calibration, type CalibrationBucket } from "./classificationEval";
import { gateOccupation, occupationRequest } from "./occupationCoding";
import { isTechOccupation } from "./occupations";

import {
  fileExtractionCache,
  type ExtractionCache,
} from "@/services/groundedExtraction";
import {
  decide,
  emptyJevStats,
  type JevRunner,
  type JevStats,
} from "@/services/jev";

/**
 * Scores occupation coding against hand labels on real postings from the
 * live snapshot: how often the proposer puts an acceptable code in its
 * candidates, how often Jev picks one, and how precise the codes that pass
 * the gate are. Recordings are Jev answers in the decision-cache format, so
 * replay is deterministic and `--live` rewrites them.
 */

/** Relative to apps/web, where vitest and the package scripts run. */
export const JOB_OCCUPATION_FIXTURE_DIR = join(
  process.cwd(),
  "src",
  "jobs",
  "__fixtures__",
  "job-occupations",
);

const LabeledOccupationSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  jobId: z.string(),
  title: z.string().min(1),
  canonicalTitle: z.string().nullable(),
  employer: z.string().min(1),
  capturedAt: z.iso.date(),
  description: z.string().min(1),
  /** Every code a careful coder could defend; empty means none fits. */
  expected: z.array(z.string().regex(/^\d{2}-\d{4}\.\d{2}$/)),
});
export type LabeledOccupation = z.infer<typeof LabeledOccupationSchema>;

export function loadOccupationCases(
  directory = JOB_OCCUPATION_FIXTURE_DIR,
): LabeledOccupation[] {
  const postings = join(directory, "postings");
  return readdirSync(postings)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) =>
      LabeledOccupationSchema.parse(
        JSON.parse(readFileSync(join(postings, name), "utf8")),
      ),
    );
}

export interface OccupationCaseResult {
  id: string;
  expected: string[];
  /** Codes the proposer offered, best first. */
  proposed: string[];
  /** Jev's top choice (a code or "none") and its confidence. */
  choice: string | null;
  confidence: number | null;
  /** The code that publishes after the gate, or null. */
  published: string | null;
}

export interface OccupationEvalResult {
  results: OccupationCaseResult[];
  total: number;
  /** An acceptable code was among the proposals. */
  proposalRecall: number;
  /** Jev's top choice was acceptable ("none" when nothing is). */
  rawAccuracy: number;
  accepted: number;
  acceptedPrecision: number;
  /** Tech-job calls on accepted codes against the labels' tech status. */
  tech: {
    truePositives: number;
    falsePositives: number;
    falseNegatives: number;
  };
  calibration: CalibrationBucket[];
  stats: JevStats;
}

function acceptable(expected: readonly string[], code: string | null): boolean {
  return code === null || code === "none"
    ? expected.length === 0
    : expected.includes(code);
}

function ratio(hits: number, total: number): number {
  return total === 0 ? 1 : hits / total;
}

/**
 * Replay (no `run`) reads each case's recording and fails when one is
 * missing. Live mode asks Jev for every case and rewrites the recordings.
 */
export async function runOccupationEval(
  options: {
    directory?: string;
    run?: JevRunner;
    cases?: readonly LabeledOccupation[];
  } = {},
): Promise<OccupationEvalResult> {
  const directory = options.directory ?? JOB_OCCUPATION_FIXTURE_DIR;
  const recordingsDirectory = join(directory, "recordings");
  const recordings = fileExtractionCache(recordingsDirectory);
  const live = options.run !== undefined;
  if (live) {
    rmSync(recordingsDirectory, { recursive: true, force: true });
  }
  const cache: ExtractionCache = live
    ? {
        read: () => Promise.resolve(undefined),
        write: (key, value) => recordings.write(key, value),
      }
    : recordings;
  const stats = emptyJevStats();

  const results: OccupationCaseResult[] = [];
  for (const testCase of options.cases ?? loadOccupationCases(directory)) {
    const proposal = occupationRequest(testCase);
    if (!proposal) {
      results.push({
        id: testCase.id,
        expected: testCase.expected,
        proposed: [],
        choice: null,
        confidence: null,
        published: null,
      });
      continue;
    }
    const answers = await decide(proposal.request, {
      run: options.run ?? null,
      cache,
      stats,
    });
    if (answers === null) {
      throw new Error(
        `No Jev recording for ${testCase.id}; the proposals, question, state, or model changed. Run pnpm jobs:eval --live to re-record.`,
      );
    }
    const decision = gateOccupation(proposal.candidates, answers);
    results.push({
      id: testCase.id,
      expected: testCase.expected,
      proposed: proposal.candidates.map((candidate) => candidate.code),
      choice: decision.choice,
      confidence: decision.classified.confidence,
      published: decision.classified.value?.code ?? null,
    });
  }

  const accepted = results.filter((result) => result.published !== null);
  const tech = { truePositives: 0, falsePositives: 0, falseNegatives: 0 };
  for (const result of results) {
    const labeledTech = result.expected.some(isTechOccupation);
    const publishedTech =
      result.published !== null && isTechOccupation(result.published);
    if (publishedTech && labeledTech) {
      tech.truePositives += 1;
    } else if (publishedTech) {
      tech.falsePositives += 1;
    } else if (labeledTech) {
      tech.falseNegatives += 1;
    }
  }
  const asked = results.filter((result) => result.choice !== null);
  return {
    results,
    total: results.length,
    proposalRecall: ratio(
      results.filter((result) =>
        result.expected.length === 0
          ? true
          : result.proposed.some((code) => result.expected.includes(code)),
      ).length,
      results.length,
    ),
    rawAccuracy: ratio(
      results.filter((result) => acceptable(result.expected, result.choice))
        .length,
      results.length,
    ),
    accepted: accepted.length,
    acceptedPrecision: ratio(
      accepted.filter((result) => acceptable(result.expected, result.published))
        .length,
      accepted.length,
    ),
    tech,
    calibration: calibration(
      asked.map((result) => ({
        expected: acceptable(result.expected, result.choice)
          ? "right"
          : "wrong",
        choice: "right",
        confidence: result.confidence!,
        published: result.published ?? "unstated",
      })),
    ),
    stats,
  };
}
