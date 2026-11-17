import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { JobPaySchema } from "@buffalo/schema";
import { z } from "zod";

import { JOB_FACT_RULES, type JobFactRules } from "./decisionGates";
import {
  payValue,
  scoreJobFacts,
  selectJobFacts,
  type JobFactScores,
} from "./descriptionFacts";
import { evaluationRecordings } from "./evaluationRecordings";
import type { DescriptionFacts } from "./facts";
import {
  allStatements,
  checkedStatements,
  checkedWorkMode,
  STATEMENT_FIELDS,
} from "./postingStatements";
import {
  BENEFITS,
  DEGREE_CLASSES,
  DEGREE_LEVELS,
  ExperienceSchema,
  FACT_WORK_MODES,
  LICENSES,
  SHIFTS,
  STATED_EMPLOYMENT_TYPES,
  SENIORITY_CLASSES,
  SKILL_REQUIREMENTS,
  SkillTagSchema,
  WORK_MODE_CLASSES,
} from "./schema";

import { emptyJevStats, type JevRunner, type JevStats } from "@/services/jev";

/**
 * Golden-set evaluation for description facts. Each fixture is a real job
 * description with hand-labeled facts; recordings are Jev's answers in the
 * decision-cache format, so replay is deterministic and `--live` rewrites
 * them. Scores are per field, on the whole set and on a fixed held-out half,
 * and the selection rules can be re-tuned on the other half without a call.
 */

/** Relative to apps/web, where vitest and the package scripts run. */
export const JOB_FACTS_FIXTURE_DIR = join(
  process.cwd(),
  "src",
  "jobs",
  "__fixtures__",
  "job-facts",
);

const ExpectedFactsSchema = z.strictObject({
  pay: JobPaySchema.nullable(),
  experience: ExperienceSchema.nullable(),
  deadline: z.iso.date().nullable(),
  skills: z.array(
    z.strictObject({
      value: SkillTagSchema,
      requirement: z.enum(SKILL_REQUIREMENTS),
    }),
  ),
});
export type ExpectedFacts = z.infer<typeof ExpectedFactsSchema>;

/** Degree, work mode, and seniority labels, for the classification eval. */
export const ExpectedClassesSchema = z.strictObject({
  degree: z.enum(DEGREE_CLASSES),
  workMode: z.enum(WORK_MODE_CLASSES),
  seniority: z.enum(SENIORITY_CLASSES),
});

const FixtureSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  sourceId: z.string(),
  title: z.string().min(1),
  employer: z.string().min(1),
  /** The source's organization, as the refresh passes it to Jev. */
  listedBy: z.string().min(1),
  url: z.url(),
  location: z.string().nullable(),
  capturedAt: z.iso.date(),
  description: z.string().min(1),
  expected: ExpectedFactsSchema,
  /** Present on the postings also labeled for Jev classification. */
  classes: ExpectedClassesSchema.optional(),
});
export type JobFactsFixture = z.infer<typeof FixtureSchema>;

export function loadJobFactsFixtures(
  directory = JOB_FACTS_FIXTURE_DIR,
): JobFactsFixture[] {
  const postings = join(directory, "postings");
  return readdirSync(postings)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) =>
      FixtureSchema.parse(
        JSON.parse(readFileSync(join(postings, name), "utf8")),
      ),
    );
}

export type Split = "tune" | "holdout";

function idHash(id: string): string {
  return createHash("sha256").update(id).digest("hex");
}

/**
 * A fixed half of the fixtures that tuning never sees. Deadlines are rare,
 * so postings with and without one are split separately (alternating in id
 * hash order) and both halves get some.
 */
export function assignSplits(
  fixtures: readonly JobFactsFixture[],
): Map<string, Split> {
  const splits = new Map<string, Split>();
  for (const hasDeadline of [true, false]) {
    fixtures
      .filter((fixture) => (fixture.expected.deadline !== null) === hasDeadline)
      .map((fixture) => fixture.id)
      .sort((a, b) => idHash(a).localeCompare(idHash(b)))
      .forEach((id, index) => {
        splits.set(id, index % 2 === 0 ? "tune" : "holdout");
      });
  }
  return splits;
}

export const FACT_FIELDS = ["pay", "experience", "deadline", "skills"] as const;
export type FactField = (typeof FACT_FIELDS)[number];

export interface Predicted {
  pay: ExpectedFacts["pay"];
  experience: ExpectedFacts["experience"];
  deadline: string | null;
  skills: ExpectedFacts["skills"];
}

export interface FieldScore {
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
  precision: number;
  recall: number;
}

export interface EvalScore {
  fields: Record<FactField, FieldScore>;
  /** Of the skills found, how many carry the labeled requirement. */
  skillRequirementAccuracy: number;
}

/** A single stated amount ("$29.56 per hour") equals a range of one. */
function comparablePay(pay: ExpectedFacts["pay"]) {
  return pay === null
    ? null
    : {
        min: pay.min ?? pay.max,
        max: pay.max ?? pay.min,
        period: pay.period,
        currency: pay.currency,
      };
}

export function sameFact(
  field: Exclude<FactField, "skills">,
  a: ExpectedFacts["pay" | "experience" | "deadline"],
  b: ExpectedFacts["pay" | "experience" | "deadline"],
): boolean {
  if (field === "pay") {
    return (
      JSON.stringify(comparablePay(JobPaySchema.nullable().parse(a))) ===
      JSON.stringify(comparablePay(JobPaySchema.nullable().parse(b)))
    );
  }
  return JSON.stringify(a) === JSON.stringify(b);
}

function ratio(hits: number, misses: number): number {
  return hits + misses === 0 ? 1 : hits / (hits + misses);
}

function finish(counts: Omit<FieldScore, "precision" | "recall">): FieldScore {
  return {
    ...counts,
    precision: ratio(counts.truePositives, counts.falsePositives),
    recall: ratio(counts.truePositives, counts.falseNegatives),
  };
}

/** Field-level precision and recall of predictions against the labels. */
export function scorePredictions(
  cases: readonly { expected: ExpectedFacts; predicted: Predicted }[],
): EvalScore {
  const counts = Object.fromEntries(
    FACT_FIELDS.map((field) => [
      field,
      { truePositives: 0, falsePositives: 0, falseNegatives: 0 },
    ]),
  ) as Record<FactField, Omit<FieldScore, "precision" | "recall">>;
  let requirementRight = 0;

  for (const { expected, predicted } of cases) {
    for (const field of ["pay", "experience", "deadline"] as const) {
      const want = expected[field];
      const got = predicted[field];
      if (got !== null && want !== null && sameFact(field, got, want)) {
        counts[field].truePositives += 1;
        continue;
      }
      if (got !== null) {
        counts[field].falsePositives += 1;
      }
      if (want !== null) {
        counts[field].falseNegatives += 1;
      }
    }
    const want = new Map(
      expected.skills.map((skill) => [skill.value, skill.requirement]),
    );
    const got = new Set(predicted.skills.map((skill) => skill.value));
    for (const skill of predicted.skills) {
      const requirement = want.get(skill.value);
      if (requirement === undefined) {
        counts.skills.falsePositives += 1;
      } else {
        counts.skills.truePositives += 1;
        requirementRight += requirement === skill.requirement ? 1 : 0;
      }
    }
    for (const skill of want.keys()) {
      if (!got.has(skill)) {
        counts.skills.falseNegatives += 1;
      }
    }
  }

  return {
    fields: Object.fromEntries(
      Object.entries(counts).map(([field, value]) => [field, finish(value)]),
    ) as Record<FactField, FieldScore>,
    skillRequirementAccuracy: ratio(
      requirementRight,
      counts.skills.truePositives - requirementRight,
    ),
  };
}

export function predictionOf(facts: DescriptionFacts): Predicted {
  return {
    pay: facts.pay?.value ?? null,
    experience: facts.experience?.value ?? null,
    deadline: facts.deadline?.value ?? null,
    skills: facts.skills.map(({ value, requirement }) => ({
      value,
      requirement,
    })),
  };
}

export interface CalibrationBucket {
  label: string;
  count: number;
  positives: number;
  /** Share of spans in the bucket that are the labeled value. */
  rate: number | null;
}

const BUCKETS: readonly [number, number][] = [
  [0, 0.05],
  [0.05, 0.1],
  [0.1, 0.2],
  [0.2, 0.35],
  [0.35, 0.5],
  [0.5, 0.7],
  [0.7, 0.9],
  [0.9, 1.0001],
];

/** One span Jev scored, and whether it is (part of) the labeled answer. */
export interface CalibrationPoint {
  field: Exclude<FactField, "experience">;
  probability: number;
  positive: boolean;
}

/**
 * Pay, deadline, and skill spans with their labels. Experience is left out:
 * a posting's alternative paths ("3 years with a master's") are true
 * experience spans that are not the published minimum, so "matches the
 * label" would misstate Jev's calibration there.
 */
export function calibrationPoints(
  scores: JobFactScores,
  expected: ExpectedFacts,
): CalibrationPoint[] {
  const pay = scores.pay.map((scored) => {
    const value = payValue(scored);
    return {
      field: "pay" as const,
      probability: scored.probability,
      positive:
        value !== null &&
        expected.pay !== null &&
        sameFact("pay", value, expected.pay),
    };
  });
  const deadline = scores.deadline.map((scored) => ({
    field: "deadline" as const,
    probability: scored.probability,
    positive: scored.candidate.date === expected.deadline,
  }));
  const tags = new Set(expected.skills.map((skill) => skill.value));
  const skills = scores.skills.map((scored) => ({
    field: "skills" as const,
    probability: scored.probability,
    positive: tags.has(scored.candidate.tag),
  }));
  return [...pay, ...deadline, ...skills];
}

export function calibrationTable(
  points: readonly CalibrationPoint[],
): CalibrationBucket[] {
  return BUCKETS.map(([min, max]) => {
    const inside = points.filter(
      (point) => point.probability >= min && point.probability < max,
    );
    const positives = inside.filter((point) => point.positive).length;
    return {
      label: `${min.toFixed(2)}-${Math.min(max, 1).toFixed(2)}`,
      count: inside.length,
      positives,
      rate: inside.length === 0 ? null : positives / inside.length,
    };
  });
}

export interface FixtureResult {
  fixture: JobFactsFixture;
  split: Split;
  scores: JobFactScores;
  predicted: Predicted;
}

export interface JobFactsEvalResult {
  results: FixtureResult[];
  all: EvalScore;
  tune: EvalScore;
  holdout: EvalScore;
  calibration: CalibrationBucket[];
  /** The same table for each field alone. */
  calibrationByField: Record<CalibrationPoint["field"], CalibrationBucket[]>;
  stats: JevStats;
}

export function scoreWith(
  results: readonly FixtureResult[],
  rules: JobFactRules,
): EvalScore {
  return scorePredictions(
    results.map((result) => ({
      expected: result.fixture.expected,
      predicted: predictionOf(selectJobFacts(result.scores, rules)),
    })),
  );
}

/**
 * Replay (no `run`) reads each fixture's recordings and fails when one is
 * missing. Live mode asks Jev for every fixture and rewrites the recordings.
 */
export async function runJobFactsEval(
  options: {
    directory?: string;
    run?: JevRunner;
    rules?: JobFactRules;
  } = {},
): Promise<JobFactsEvalResult> {
  const directory = options.directory ?? JOB_FACTS_FIXTURE_DIR;
  const rules = options.rules ?? JOB_FACT_RULES;
  const cache = evaluationRecordings(directory, options.run !== undefined);
  const stats = emptyJevStats();

  const fixtures = loadJobFactsFixtures(directory);
  const splits = assignSplits(fixtures);
  const results: FixtureResult[] = [];
  for (const fixture of fixtures) {
    const scores = await scoreJobFacts(
      {
        title: fixture.title,
        location: fixture.location,
        description: fixture.description,
        reference: new Date(`${fixture.capturedAt}T12:00:00Z`),
      },
      { run: options.run ?? null, cache, stats },
    );
    if (scores === null) {
      throw new Error(
        `No Jev recording for ${fixture.id}; a question, span, or fixture changed. Run pnpm jobs:eval --live to re-record.`,
      );
    }
    results.push({
      fixture,
      split: splits.get(fixture.id) ?? "holdout",
      scores,
      predicted: predictionOf(selectJobFacts(scores, rules)),
    });
  }
  const points = results.flatMap((result) =>
    calibrationPoints(result.scores, result.fixture.expected),
  );
  const bySplit = (split: Split) =>
    results.filter((result) => result.split === split);
  return {
    results,
    all: scoreWith(results, rules),
    tune: scoreWith(bySplit("tune"), rules),
    holdout: scoreWith(bySplit("holdout"), rules),
    calibration: calibrationTable(points),
    calibrationByField: {
      pay: calibrationTable(points.filter((point) => point.field === "pay")),
      deadline: calibrationTable(
        points.filter((point) => point.field === "deadline"),
      ),
      skills: calibrationTable(
        points.filter((point) => point.field === "skills"),
      ),
    },
    stats,
  };
}

const FLOORS = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
const MARGINS = [0, 0.05, 0.1, 0.15, 0.2, 0.3];

/** Precision counts twice as much as recall: a wrong fact is worse than none. */
function fHalf(score: FieldScore): number {
  const { precision, recall } = score;
  return precision + recall === 0
    ? 0
    : (1.25 * precision * recall) / (0.25 * precision + recall);
}

/**
 * The rule per field with the best F0.5 on `results`. A small set ties over
 * a range of rules; the strictest tied rule is kept, because live postings
 * carry more decoys than the labeled ones. Only the tuning half should be
 * passed in.
 */
export function tuneRules(results: readonly FixtureResult[]): JobFactRules {
  const tuned = { ...JOB_FACT_RULES } as JobFactRules;
  for (const field of FACT_FIELDS) {
    const margins =
      field === "experience" || field === "skills" ? [0] : MARGINS;
    const scored = FLOORS.flatMap((floor) =>
      margins.map((margin) => {
        const rule = { floor, margin };
        return {
          rule,
          value: fHalf(
            scoreWith(results, { ...tuned, [field]: rule }).fields[field],
          ),
        };
      }),
    );
    const best = Math.max(...scored.map((entry) => entry.value));
    const ties = scored.filter((entry) => entry.value > best - 1e-9);
    const floor = Math.max(...ties.map((entry) => entry.rule.floor));
    const margin = Math.max(
      ...ties
        .filter((entry) => entry.rule.floor === floor)
        .map((entry) => entry.rule.margin),
    );
    tuned[field] = { floor, margin };
  }
  return tuned;
}

/**
 * The posting-statements set: real postings from the bundled snapshot,
 * labeled by readers who never saw the code (see its README). Code reads
 * every statement, so the eval needs no recordings.
 */
export const POSTING_STATEMENTS_FIXTURE_DIR = join(
  process.cwd(),
  "src",
  "jobs",
  "__fixtures__",
  "posting-statements",
);

const ExpectedStatementsSchema = z.strictObject({
  workMode: z.enum(FACT_WORK_MODES).nullable(),
  employmentType: z.enum(STATED_EMPLOYMENT_TYPES).nullable(),
  shifts: z.array(z.enum(SHIFTS)),
  hoursPerWeek: z.strictObject({ min: z.number(), max: z.number() }).nullable(),
  licenses: z.array(z.enum(LICENSES)),
  entryLevel: z.boolean(),
  requiredDegree: z.enum(DEGREE_LEVELS).nullable(),
  union: z.boolean().nullable(),
  benefits: z.array(z.enum(BENEFITS)),
  signOnBonus: z
    .strictObject({ amount: z.number(), upTo: z.boolean() })
    .nullable(),
});
export type ExpectedStatements = z.infer<typeof ExpectedStatementsSchema>;

const StatementFixtureSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  sourceId: z.string(),
  title: z.string().min(1),
  employer: z.string(),
  url: z.string(),
  capturedAt: z.iso.date(),
  description: z.string().min(1),
  expected: ExpectedStatementsSchema,
  labelNotes: z.string().optional(),
  /** Where a label was corrected after scoring, and why. */
  adjudication: z.string().optional(),
});
export type StatementFixture = z.infer<typeof StatementFixtureSchema>;

/**
 * "tune" (postings/) is the half the readers were written against;
 * "holdout" (holdout/) was labeled after the readers were frozen and is the
 * honest precision.
 */
export type StatementSplit = "tune" | "holdout";

export function loadStatementFixtures(
  split: StatementSplit,
  directory = POSTING_STATEMENTS_FIXTURE_DIR,
): StatementFixture[] {
  const postings = join(directory, split === "tune" ? "postings" : "holdout");
  return readdirSync(postings)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) =>
      StatementFixtureSchema.parse(
        JSON.parse(readFileSync(join(postings, name), "utf8")),
      ),
    );
}

export const STATEMENT_EVAL_FIELDS = ["workMode", ...STATEMENT_FIELDS] as const;
export type StatementEvalField = (typeof STATEMENT_EVAL_FIELDS)[number];

/** What code reads from one posting, quote-checked and ungated, in the labels' shape. */
export function statementPrediction(fixture: {
  title: string;
  description: string;
}): ExpectedStatements {
  const posting = { title: fixture.title, markdown: fixture.description };
  const read = checkedStatements(allStatements(posting), posting);
  const values = <T extends string>(facts: readonly { value: T }[]) =>
    [...new Set(facts.map((fact) => fact.value))].sort();
  const bonus = read.signOnBonus?.value ?? null;
  return {
    workMode: checkedWorkMode(posting)?.value ?? null,
    employmentType: read.employmentType?.value ?? null,
    shifts: values(read.shifts),
    hoursPerWeek: read.hoursPerWeek?.value ?? null,
    licenses: values(read.licenses),
    entryLevel: read.entryLevel !== null,
    requiredDegree: read.requiredDegree?.value ?? null,
    union: read.union?.value ?? null,
    benefits: values(read.benefits),
    signOnBonus: bonus ? { amount: bonus.amount, upTo: bonus.upTo } : null,
  };
}

/** A field's items: each tag of a list, or its one value; false and null are none. */
function statementItems(
  field: StatementEvalField,
  value: ExpectedStatements,
): string[] {
  const raw = value[field];
  if (Array.isArray(raw)) {
    return raw.map(String);
  }
  return raw === null || raw === false ? [] : [JSON.stringify(raw)];
}

export interface StatementMiss {
  fixture: string;
  field: StatementEvalField;
  kind: "false-positive" | "false-negative";
  item: string;
}

export interface StatementScore {
  postings: number;
  fields: Record<StatementEvalField, FieldScore>;
  misses: StatementMiss[];
}

export interface StatementEvalResult {
  tune: StatementScore;
  holdout: StatementScore;
  all: StatementScore;
}

/** Item-level precision and recall per field, on each split and on both. */
export function runStatementEval(
  directory = POSTING_STATEMENTS_FIXTURE_DIR,
): StatementEvalResult {
  const tune = loadStatementFixtures("tune", directory);
  const holdout = loadStatementFixtures("holdout", directory);
  return {
    tune: scoreStatements(tune),
    holdout: scoreStatements(holdout),
    all: scoreStatements([...tune, ...holdout]),
  };
}

export function scoreStatements(
  fixtures: readonly StatementFixture[],
): StatementScore {
  const counts = Object.fromEntries(
    STATEMENT_EVAL_FIELDS.map((field) => [
      field,
      { truePositives: 0, falsePositives: 0, falseNegatives: 0 },
    ]),
  ) as Record<StatementEvalField, Omit<FieldScore, "precision" | "recall">>;
  const misses: StatementMiss[] = [];
  for (const fixture of fixtures) {
    const predicted = statementPrediction(fixture);
    for (const field of STATEMENT_EVAL_FIELDS) {
      const want = new Set(statementItems(field, fixture.expected));
      const got = new Set(statementItems(field, predicted));
      for (const item of got) {
        if (want.has(item)) {
          counts[field].truePositives += 1;
        } else {
          counts[field].falsePositives += 1;
          misses.push({
            fixture: fixture.id,
            field,
            kind: "false-positive",
            item,
          });
        }
      }
      for (const item of want) {
        if (!got.has(item)) {
          counts[field].falseNegatives += 1;
          misses.push({
            fixture: fixture.id,
            field,
            kind: "false-negative",
            item,
          });
        }
      }
    }
  }
  return {
    postings: fixtures.length,
    fields: Object.fromEntries(
      Object.entries(counts).map(([field, value]) => [field, finish(value)]),
    ) as Record<StatementEvalField, FieldScore>,
    misses,
  };
}
