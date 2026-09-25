import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";

import { z } from "zod";

import { extractJobFacts, type JobFactsExtraction } from "./factExtraction";
import type { DescriptionFacts } from "./facts";
import {
  DegreeSchema,
  ExperienceSchema,
  FACT_WORK_MODES,
  JobPaySchema,
  SENIORITY_LEVELS,
  SkillTagSchema,
} from "./schema";

import {
  fileExtractionCache,
  type ExtractionCache,
} from "@/services/groundedExtraction";
import type { createStructuredResponse } from "@/services/openaiClient";

/**
 * Golden-set evaluation for job facts. Each fixture is a real, trimmed job
 * description with hand-verified facts; recordings are model answers stored
 * in the extraction cache format, so replay is deterministic and a live run
 * simply rewrites them.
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
  degree: DegreeSchema.nullable(),
  experience: ExperienceSchema.nullable(),
  workMode: z.enum(FACT_WORK_MODES).nullable(),
  seniority: z.enum(SENIORITY_LEVELS).nullable(),
  skills: z.array(SkillTagSchema),
});
export type ExpectedFacts = z.infer<typeof ExpectedFactsSchema>;

const FixtureSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  sourceId: z.string(),
  title: z.string().min(1),
  employer: z.string().min(1),
  /** The source's organization, as the refresh passes it to Jev. */
  listedBy: z.string().min(1),
  url: z.url(),
  capturedAt: z.iso.date(),
  description: z.string().min(1),
  expected: ExpectedFactsSchema,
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

// ━━━ Scoring ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

type Predicted = {
  [Field in keyof ExpectedFacts]: ExpectedFacts[Field];
};

const SCALAR_FIELDS = [
  "pay",
  "degree",
  "experience",
  "workMode",
  "seniority",
] as const;
type ScoredField = (typeof SCALAR_FIELDS)[number] | "skills";

export interface FieldScore {
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
  precision: number;
  recall: number;
}

export interface EvalScore {
  fields: Record<ScoredField, FieldScore>;
  overall: FieldScore;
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

function same(field: (typeof SCALAR_FIELDS)[number], a: unknown, b: unknown) {
  if (field === "pay") {
    return (
      JSON.stringify(comparablePay(a as ExpectedFacts["pay"])) ===
      JSON.stringify(comparablePay(b as ExpectedFacts["pay"]))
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

/** Field-level precision and recall of predictions against the golden set. */
export function scoreJobFacts(
  cases: readonly { expected: ExpectedFacts; predicted: Predicted }[],
): EvalScore {
  const counts = Object.fromEntries(
    [...SCALAR_FIELDS, "skills"].map((field) => [
      field,
      { truePositives: 0, falsePositives: 0, falseNegatives: 0 },
    ]),
  ) as Record<ScoredField, Omit<FieldScore, "precision" | "recall">>;

  for (const { expected, predicted } of cases) {
    for (const field of SCALAR_FIELDS) {
      const want = expected[field];
      const got = predicted[field];
      if (got !== null && want !== null && same(field, got, want)) {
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
    const want = new Set(expected.skills);
    const got = new Set(predicted.skills);
    for (const skill of got) {
      if (want.has(skill)) {
        counts.skills.truePositives += 1;
      } else {
        counts.skills.falsePositives += 1;
      }
    }
    for (const skill of want) {
      if (!got.has(skill)) {
        counts.skills.falseNegatives += 1;
      }
    }
  }

  const all = Object.values(counts).reduce(
    (total, field) => ({
      truePositives: total.truePositives + field.truePositives,
      falsePositives: total.falsePositives + field.falsePositives,
      falseNegatives: total.falseNegatives + field.falseNegatives,
    }),
    { truePositives: 0, falsePositives: 0, falseNegatives: 0 },
  );
  return {
    fields: Object.fromEntries(
      Object.entries(counts).map(([field, value]) => [field, finish(value)]),
    ) as Record<ScoredField, FieldScore>,
    overall: finish(all),
  };
}

export function verifiedPrediction(facts: DescriptionFacts): Predicted {
  return {
    pay: facts.pay?.value ?? null,
    degree: facts.degree?.value ?? null,
    experience: facts.experience?.value ?? null,
    workMode: facts.workMode?.value ?? null,
    seniority: facts.seniority?.value ?? null,
    skills: facts.skills.map((skill) => skill.value),
  };
}

/** What the model claimed, taken at its word: the baseline verification must beat. */
export function unverifiedPrediction(output: JobFactsExtraction): Predicted {
  return {
    pay: output.pay.value ? { ...output.pay.value, currency: "USD" } : null,
    degree: output.degree.value,
    experience: output.experience.value,
    workMode: output.workMode.value,
    seniority: output.seniority.value,
    skills: output.skills
      .map((skill) => skill.value?.trim().toLowerCase().replace(/\s+/g, " "))
      .filter((skill): skill is string => Boolean(skill)),
  };
}

// ━━━ Running ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface FixtureResult {
  fixture: JobFactsFixture;
  verified: Predicted;
  unverified: Predicted;
  rejected: string[];
}

export interface JobFactsEvalResult {
  results: FixtureResult[];
  verified: EvalScore;
  unverified: EvalScore;
}

/**
 * Replay (no `create`) reads each fixture's recording and fails when one is
 * missing. Live mode calls the model for every fixture and rewrites the
 * recordings.
 */
export async function runJobFactsEval(
  options: {
    directory?: string;
    create?: typeof createStructuredResponse;
  } = {},
): Promise<JobFactsEvalResult> {
  const directory = options.directory ?? JOB_FACTS_FIXTURE_DIR;
  const recordingsDirectory = join(directory, "recordings");
  const recordings = fileExtractionCache(recordingsDirectory);
  const live = options.create !== undefined;
  if (live) {
    rmSync(recordingsDirectory, { recursive: true, force: true });
  }
  const cache: ExtractionCache = live
    ? {
        read: () => Promise.resolve(undefined),
        write: (key, value) => recordings.write(key, value),
      }
    : recordings;

  const results: FixtureResult[] = [];
  for (const fixture of loadJobFactsFixtures(directory)) {
    const result = await extractJobFacts({
      title: fixture.title,
      description: fixture.description,
      url: fixture.url,
      cache,
      create:
        options.create ??
        (() => {
          throw new Error(
            `No recording for ${fixture.id}; the prompt, schema, or text changed. Run pnpm jobs:eval --live to re-record.`,
          );
        }),
    });
    results.push({
      fixture,
      verified: verifiedPrediction(result.facts),
      unverified: unverifiedPrediction(result.output),
      rejected: result.rejected,
    });
  }
  const score = (pick: (result: FixtureResult) => Predicted) =>
    scoreJobFacts(
      results.map((result) => ({
        expected: result.fixture.expected,
        predicted: pick(result),
      })),
    );
  return {
    results,
    verified: score((result) => result.verified),
    unverified: score((result) => result.unverified),
  };
}
