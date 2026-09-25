import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";

import { z } from "zod";

import {
  classificationRequest,
  gateClassification,
  parseClassificationAnswers,
  type ClassificationInput,
} from "./classify";
import { loadJobFactsFixtures, type ExpectedFacts } from "./factsEval";
import {
  DEGREE_CLASSES,
  SENIORITY_CLASSES,
  UNSTATED,
  WORK_MODE_CLASSES,
} from "./schema";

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
 * Scores Jev's degree, work mode, and seniority decisions against hand
 * labels: the ten golden job-facts postings plus a labeled set drawn from the
 * live snapshot. Recordings are Jev answers in the decision-cache format, so
 * replay is deterministic and `--live` simply rewrites them.
 */

/** Relative to apps/web, where vitest and the package scripts run. */
export const JOB_CLASSIFICATION_FIXTURE_DIR = join(
  process.cwd(),
  "src",
  "jobs",
  "__fixtures__",
  "job-classifications",
);

const ExpectedClassesSchema = z.strictObject({
  degree: z.enum(DEGREE_CLASSES),
  workMode: z.enum(WORK_MODE_CLASSES),
  seniority: z.enum(SENIORITY_CLASSES),
});
type ExpectedClasses = z.infer<typeof ExpectedClassesSchema>;

const LabeledPostingSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  sourceId: z.string(),
  title: z.string().min(1),
  employer: z.string().min(1),
  listedBy: z.string().min(1),
  url: z.url(),
  capturedAt: z.iso.date(),
  description: z.string().min(1),
  expected: ExpectedClassesSchema,
});

export interface ClassificationCase {
  id: string;
  set: "golden" | "labeled";
  input: ClassificationInput;
  expected: ExpectedClasses;
}

/** The golden facts as classification labels; a null fact is "unstated". */
export function classesFromFacts(expected: ExpectedFacts): ExpectedClasses {
  const degree = expected.degree;
  return {
    degree:
      degree === null
        ? UNSTATED
        : degree.level === "high_school"
          ? "not_required"
          : degree.requirement,
    workMode: expected.workMode ?? UNSTATED,
    seniority: expected.seniority ?? UNSTATED,
  };
}

export function loadClassificationCases(
  directory = JOB_CLASSIFICATION_FIXTURE_DIR,
): ClassificationCase[] {
  const golden = loadJobFactsFixtures().map(
    (fixture): ClassificationCase => ({
      id: fixture.id,
      set: "golden",
      input: {
        title: fixture.title,
        employer: fixture.employer,
        listedBy: fixture.listedBy,
        description: fixture.description,
      },
      expected: classesFromFacts(fixture.expected),
    }),
  );
  const postings = join(directory, "postings");
  const labeled = readdirSync(postings)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => {
      const fixture = LabeledPostingSchema.parse(
        JSON.parse(readFileSync(join(postings, name), "utf8")),
      );
      return {
        id: fixture.id,
        set: "labeled" as const,
        input: {
          title: fixture.title,
          employer: fixture.employer,
          listedBy: fixture.listedBy,
          description: fixture.description,
        },
        expected: fixture.expected,
      };
    });
  return [...golden, ...labeled];
}

// ━━━ Scoring ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const EVAL_FIELDS = ["degree", "workMode", "seniority"] as const;
export type EvalField = (typeof EVAL_FIELDS)[number];

export interface FieldDecision {
  expected: string;
  /** Jev's top choice before gating. */
  choice: string;
  confidence: number;
  /** What publishes: the choice when accepted, "unstated" otherwise. */
  published: string;
}

export interface CaseResult {
  id: string;
  set: ClassificationCase["set"];
  fields: Record<EvalField, FieldDecision>;
}

export interface FieldAccuracy {
  total: number;
  /** Top choice equals the label. */
  rawCorrect: number;
  rawAccuracy: number;
  /** Published value equals the label. */
  publishedCorrect: number;
  publishedAccuracy: number;
  /** Decisions that passed the gate with a stated value, and how many were right. */
  accepted: number;
  acceptedCorrect: number;
  acceptedPrecision: number;
}

export interface CalibrationBucket {
  label: string;
  min: number;
  max: number;
  count: number;
  correct: number;
  accuracy: number | null;
}

const BUCKETS: readonly [number, number][] = [
  [0, 0.5],
  [0.5, 0.7],
  [0.7, 0.8],
  [0.8, 0.9],
  [0.9, 0.95],
  [0.95, 1.0001],
];

function ratio(hits: number, total: number): number {
  return total === 0 ? 1 : hits / total;
}

export function fieldAccuracy(
  decisions: readonly FieldDecision[],
): FieldAccuracy {
  const rawCorrect = decisions.filter((d) => d.choice === d.expected).length;
  const publishedCorrect = decisions.filter(
    (d) => d.published === d.expected,
  ).length;
  const accepted = decisions.filter((d) => d.published !== UNSTATED);
  const acceptedCorrect = accepted.filter(
    (d) => d.published === d.expected,
  ).length;
  return {
    total: decisions.length,
    rawCorrect,
    rawAccuracy: ratio(rawCorrect, decisions.length),
    publishedCorrect,
    publishedAccuracy: ratio(publishedCorrect, decisions.length),
    accepted: accepted.length,
    acceptedCorrect,
    acceptedPrecision: ratio(acceptedCorrect, accepted.length),
  };
}

/** Confidence bucket -> how often the top choice was right. */
export function calibration(
  decisions: readonly FieldDecision[],
): CalibrationBucket[] {
  return BUCKETS.map(([min, max]) => {
    const inBucket = decisions.filter(
      (d) => d.confidence >= min && d.confidence < max,
    );
    const correct = inBucket.filter((d) => d.choice === d.expected).length;
    return {
      label: `${min.toFixed(2)}-${Math.min(max, 1).toFixed(2)}`,
      min,
      max: Math.min(max, 1),
      count: inBucket.length,
      correct,
      accuracy: inBucket.length === 0 ? null : correct / inBucket.length,
    };
  });
}

// ━━━ Running ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface ClassificationEvalResult {
  results: CaseResult[];
  fields: Record<EvalField, FieldAccuracy>;
  calibration: CalibrationBucket[];
  stats: JevStats;
}

/**
 * Replay (no `run`) reads each case's recording and fails when one is
 * missing. Live mode asks Jev for every case and rewrites the recordings.
 */
export async function runClassificationEval(
  options: {
    directory?: string;
    run?: JevRunner;
    cases?: readonly ClassificationCase[];
  } = {},
): Promise<ClassificationEvalResult> {
  const directory = options.directory ?? JOB_CLASSIFICATION_FIXTURE_DIR;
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

  const results: CaseResult[] = [];
  for (const testCase of options.cases ?? loadClassificationCases(directory)) {
    const answers = await decide(classificationRequest(testCase.input), {
      run: options.run ?? null,
      cache,
      stats,
    });
    if (answers === null) {
      throw new Error(
        `No Jev recording for ${testCase.id}; the questions, state, or model changed. Run pnpm jobs:eval --live to re-record.`,
      );
    }
    const parsed = parseClassificationAnswers(answers);
    const { classified } = gateClassification(parsed);
    const decision = (field: EvalField): FieldDecision => {
      const answer = parsed[field];
      const published = classified[field];
      if (!answer || !published) {
        throw new Error(`${testCase.id}: Jev did not answer ${field}`);
      }
      return {
        expected: testCase.expected[field],
        choice: answer.choice,
        confidence: answer.confidence,
        published: published.value,
      };
    };
    results.push({
      id: testCase.id,
      set: testCase.set,
      fields: {
        degree: decision("degree"),
        workMode: decision("workMode"),
        seniority: decision("seniority"),
      },
    });
  }

  const all = results.flatMap((result) => Object.values(result.fields));
  return {
    results,
    fields: Object.fromEntries(
      EVAL_FIELDS.map((field) => [
        field,
        fieldAccuracy(results.map((result) => result.fields[field])),
      ]),
    ) as Record<EvalField, FieldAccuracy>,
    calibration: calibration(all),
    stats,
  };
}
