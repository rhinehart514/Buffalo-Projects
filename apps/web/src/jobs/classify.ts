import type { SystemOneRequest } from "@typesafe-ai/sdk";
import { z } from "zod";

import { JOB_DECISION_GATES } from "./decisionGates";
import { descriptionMarkdown } from "./description";
import {
  DEGREE_CLASSES,
  SENIORITY_CLASSES,
  UNSTATED,
  WORK_MODE_CLASSES,
  type JobClassifications,
  type PublishedJob,
} from "./schema";

import type { ExtractionCache } from "@/services/groundedExtraction";
import {
  choiceAnswerSchema,
  choiceFromEnum,
  decide,
  emptyJevStats,
  gate,
  mapLimited,
  score,
  ScoreAnswerSchema,
  type GateOutcome,
  type JevRunner,
  type JevStats,
} from "@/services/jev";

/**
 * Jev classifies each posting's degree requirement, work mode, seniority, and
 * builder fit. These are decisions with calibrated confidence, published next
 * to (never inside) the quote-backed facts, and only past the gates in
 * `decisionGates.ts`.
 */

// ━━━ Questions ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const DEGREE_QUESTION = choiceFromEnum(
  "What does this job posting state about needing a college degree?",
  DEGREE_CLASSES,
  {
    required:
      "A college degree (associate, bachelor's, doctorate, or higher) is required, with no alternative",
    preferred:
      "A college degree or college coursework is preferred or a plus, or equivalent experience can replace a required degree",
    not_required:
      "The posting asks for at most a high school diploma or GED, or says no degree is needed, and prefers no college degree",
    unstated: "The posting does not mention education",
  },
);

const WORK_MODE_QUESTION = choiceFromEnum(
  "Where does this job posting say the work is done? Choose unstated unless the posting says so in words; do not infer it from the kind of work.",
  WORK_MODE_CLASSES,
  {
    onsite:
      "The posting says the job is on site, in person, or in the office, with no remote option",
    hybrid:
      "The posting says the job mixes remote work with time on site or in the office",
    remote: "The posting says the job is fully remote or work from home",
    unstated:
      "The posting does not say whether the job is on site, hybrid, or remote",
  },
);

const SENIORITY_QUESTION = choiceFromEnum(
  "What seniority level does this job posting name in its title or text? Choose unstated unless the posting names a level; do not infer it from the kind of work.",
  SENIORITY_CLASSES,
  {
    intern: "An internship, co-op, or position for current students",
    entry:
      "Named as entry level, junior, trainee, or level I, or open to people with no experience",
    mid: "Named as intermediate, experienced, or level II or III",
    senior: "Named as senior, principal, or staff",
    lead: "Named as a lead, supervisor, or manager of people",
    executive:
      "A director, vice president, chief, or C-level role leading a function",
    unstated: "The posting does not name a level",
  },
);

/** Rubric index / (length - 1) is the published 0-1 builder fit. */
const BUILDER_FIT_RUBRIC = [
  "Unrelated to building products, companies, or technology",
  "Supports a business, but the work itself is not building anything new",
  "Useful to builders: technical, product, design, or growth work at an established organization",
  "Core builder work: engineering, product, design, research, or an early role at a startup",
] as const;

const BUILDER_FIT_QUESTION = score(
  "How relevant is this job to people who build projects, companies, or technology, such as founders, engineers, designers, and makers?",
  BUILDER_FIT_RUBRIC,
);

const MAX_DESCRIPTION_CHARS = 12_000;

export interface ClassificationInput {
  title: string;
  employer: string | null;
  /** Where the listing was found, e.g. "43North" or the employer itself. */
  listedBy: string | null;
  description: string | null;
}

/**
 * One request per posting. Without a description Jev can still judge
 * seniority and builder fit from the title and employer, but not degree or
 * work mode.
 */
export function classificationRequest(
  input: ClassificationInput,
): SystemOneRequest {
  const description = input.description
    ? descriptionMarkdown(input.description).slice(0, MAX_DESCRIPTION_CHARS)
    : null;
  const state = {
    title: input.title.trim(),
    employer: input.employer,
    listedBy: input.listedBy,
  };
  return description
    ? {
        state: { ...state, description },
        questions: {
          degree: DEGREE_QUESTION,
          workMode: WORK_MODE_QUESTION,
          seniority: SENIORITY_QUESTION,
          builderFit: BUILDER_FIT_QUESTION,
        },
      }
    : {
        state,
        questions: {
          seniority: SENIORITY_QUESTION,
          builderFit: BUILDER_FIT_QUESTION,
        },
      };
}

export function classificationInput(job: PublishedJob): ClassificationInput {
  return {
    title: job.title ?? "",
    employer: job.employer,
    listedBy: job.source.organization,
    description: job.description,
  };
}

// ━━━ Answers ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const AnswersSchema = z.object({
  degree: choiceAnswerSchema(DEGREE_CLASSES).optional(),
  workMode: choiceAnswerSchema(WORK_MODE_CLASSES).optional(),
  seniority: choiceAnswerSchema(SENIORITY_CLASSES),
  builderFit: ScoreAnswerSchema,
});
export type ClassificationAnswers = z.infer<typeof AnswersSchema>;

export const CLASSIFIED_FIELDS = [
  "degree",
  "workMode",
  "seniority",
  "builderFit",
] as const;
export type ClassifiedField = (typeof CLASSIFIED_FIELDS)[number];

export interface GatedClassification {
  /** Occupation is coded separately (`occupationCoding.ts`). */
  classified: Omit<JobClassifications, "occupation">;
  outcomes: Partial<Record<ClassifiedField, GateOutcome>>;
}

function gatedChoice<T extends string>(
  answer: { choice: T; confidence: number } | undefined,
  field: Exclude<ClassifiedField, "builderFit">,
  outcomes: GatedClassification["outcomes"],
): { value: T | typeof UNSTATED; confidence: number } | null {
  if (!answer) {
    return null;
  }
  const outcome = gate(answer.confidence, JOB_DECISION_GATES[field]);
  outcomes[field] = outcome;
  return {
    value: outcome === "accept" ? answer.choice : UNSTATED,
    confidence: answer.confidence,
  };
}

/** Jev's answers, checked against the question enums. */
export function parseClassificationAnswers<T>(
  answers: T,
): ClassificationAnswers {
  return AnswersSchema.parse(answers);
}

/** Applies each field's gate to parsed answers. */
export function gateClassification(
  parsed: ClassificationAnswers,
): GatedClassification {
  const outcomes: GatedClassification["outcomes"] = {};
  const levels = BUILDER_FIT_RUBRIC.length - 1;
  const fitOutcome = gate(
    parsed.builderFit.confidence,
    JOB_DECISION_GATES.builderFit,
  );
  outcomes.builderFit = fitOutcome;
  return {
    classified: {
      degree: gatedChoice(parsed.degree, "degree", outcomes),
      workMode: gatedChoice(parsed.workMode, "workMode", outcomes),
      seniority: gatedChoice(parsed.seniority, "seniority", outcomes),
      builderFit: {
        value:
          fitOutcome === "accept"
            ? Math.round((parsed.builderFit.score / levels) * 100) / 100
            : null,
        confidence: parsed.builderFit.confidence,
      },
    },
    outcomes,
  };
}

export async function classifyJob(
  input: ClassificationInput,
  options: { run: JevRunner | null; cache?: ExtractionCache; stats?: JevStats },
): Promise<GatedClassification | null> {
  const answers = await decide(classificationRequest(input), options);
  return answers === null
    ? null
    : gateClassification(parseClassificationAnswers(answers));
}

// ━━━ Refresh ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const MAX_JEV_IN_FLIGHT = 20;

type OutcomeCounts = Record<GateOutcome, number>;

export interface JobClassificationReport {
  /** Jobs asked all four questions / only seniority and builder fit. */
  withDescription: number;
  titleOnly: number;
  classified: number;
  /** No runner and no cached answer: the previous snapshot's decisions were kept. */
  kept: number;
  failed: number;
  failureSamples: string[];
  calls: number;
  cacheHits: number;
  inputTokens: number;
  outputTokens: number;
  wallMs: number;
  gates: Record<ClassifiedField, OutcomeCounts>;
  /** Published values after gating, over every job classified this run. */
  distribution: {
    degree: Record<string, number>;
    workMode: Record<string, number>;
    seniority: Record<string, number>;
    /** Accepted builder fit rounded to quarters; "unknown" when gated out. */
    builderFit: Record<string, number>;
  };
}

function emptyReport(): JobClassificationReport {
  const outcomes = () => ({ accept: 0, unsure: 0, reject: 0 });
  return {
    withDescription: 0,
    titleOnly: 0,
    classified: 0,
    kept: 0,
    failed: 0,
    failureSamples: [],
    calls: 0,
    cacheHits: 0,
    inputTokens: 0,
    outputTokens: 0,
    wallMs: 0,
    gates: {
      degree: outcomes(),
      workMode: outcomes(),
      seniority: outcomes(),
      builderFit: outcomes(),
    },
    distribution: { degree: {}, workMode: {}, seniority: {}, builderFit: {} },
  };
}

function tally(counts: Record<string, number>, key: string): void {
  counts[key] = (counts[key] ?? 0) + 1;
}

function record(report: JobClassificationReport, gated: GatedClassification) {
  report.classified += 1;
  for (const [field, outcome] of Object.entries(gated.outcomes)) {
    report.gates[field as ClassifiedField][outcome] += 1;
  }
  const { degree, workMode, seniority, builderFit } = gated.classified;
  if (degree) {
    tally(report.distribution.degree, degree.value);
  }
  if (workMode) {
    tally(report.distribution.workMode, workMode.value);
  }
  if (seniority) {
    tally(report.distribution.seniority, seniority.value);
  }
  tally(
    report.distribution.builderFit,
    builderFit?.value == null
      ? "unknown"
      : (Math.round(builderFit.value * 4) / 4).toFixed(2),
  );
}

/**
 * Classifies every job that has a title. The decision cache is keyed on the
 * request (state, questions, model), so an unchanged posting reuses its
 * answer and a daily run never flips it. A job with no runner and nothing
 * cached, or whose call fails, keeps the decisions it had last snapshot.
 */
export async function refreshJobClassifications(
  jobs: readonly PublishedJob[],
  previousJobs: readonly PublishedJob[],
  options: { run: JevRunner | null; cache?: ExtractionCache },
): Promise<{ jobs: PublishedJob[]; report: JobClassificationReport }> {
  const started = Date.now();
  const report = emptyReport();
  const stats = emptyJevStats();
  const previousById = new Map(
    previousJobs.map((job) => [job.id, job.classified] as const),
  );

  const results = await mapLimited(jobs, MAX_JEV_IN_FLIGHT, async (job) => {
    const previous = previousById.get(job.id) ?? job.classified;
    if (!job.title?.trim()) {
      return { ...job, classified: previous };
    }
    if (job.description) {
      report.withDescription += 1;
    } else {
      report.titleOnly += 1;
    }
    try {
      const gated = await classifyJob(classificationInput(job), {
        run: options.run,
        cache: options.cache,
        stats,
      });
      if (gated === null) {
        report.kept += 1;
        return { ...job, classified: previous };
      }
      record(report, gated);
      return { ...job, classified: { ...previous, ...gated.classified } };
    } catch (error) {
      report.failed += 1;
      if (report.failureSamples.length < 20) {
        report.failureSamples.push(
          `${job.id}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
      return { ...job, classified: previous };
    }
  });

  Object.assign(report, stats);
  report.wallMs = Date.now() - started;
  return { jobs: results, report };
}
