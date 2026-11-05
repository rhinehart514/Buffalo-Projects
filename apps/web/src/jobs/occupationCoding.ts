import type { SystemOneRequest } from "@typesafe-ai/sdk";

import { JOB_DECISION_GATES } from "./decisionGates";
import { descriptionMarkdown } from "./description";
import {
  proposeOccupations,
  type OccupationCandidate,
} from "./occupationMatch";
import { isTechOccupation, majorGroup } from "./occupations";
import type { JobClassifications, PublishedJob } from "./schema";

import type { ExtractionCache } from "@/services/groundedExtraction";
import {
  choice,
  choiceAnswerSchema,
  decide,
  emptyJevStats,
  gate,
  mapLimited,
  type GateOutcome,
  type JevAnswers,
  type JevRunner,
  type JevStats,
} from "@/services/jev";

/**
 * Codes each posting with an O*NET-SOC 2019 occupation by propose and pick:
 * `occupationMatch.ts` proposes the occupations whose O*NET job titles best
 * match the posting title, and Jev picks one of them, or none, from the
 * title and the start of the description. Jev never names a code itself, so
 * every published code is a real O*NET-SOC occupation.
 */

const NONE = "none";
/** Enough of the description to reach the duties past most employer introductions. */
const MAX_EXCERPT_CHARS = 4_000;

const OCCUPATION_INSTRUCTIONS =
  "Which occupation best describes the main work this job posting hires for? Judge by the duties, not the employer's industry or the department name. Choose none if no option describes the work.";

export interface OccupationInput {
  title: string;
  canonicalTitle: string | null;
  employer: string | null;
  description: string | null;
}

export function occupationInput(job: PublishedJob): OccupationInput {
  return {
    title: job.title ?? "",
    canonicalTitle: job.canonicalTitle,
    employer: job.employer,
    description: job.description,
  };
}

/** The proposals plus the one Jev request that picks among them; null without proposals. */
export function occupationRequest(input: OccupationInput): {
  candidates: OccupationCandidate[];
  request: SystemOneRequest;
} | null {
  const candidates = proposeOccupations(input.title, input.canonicalTitle);
  if (candidates.length === 0) {
    return null;
  }
  const excerpt = input.description
    ? descriptionMarkdown(input.description).slice(0, MAX_EXCERPT_CHARS)
    : null;
  const criteria: Record<string, string> = {};
  for (const candidate of candidates) {
    criteria[candidate.code] = `${candidate.title}: ${candidate.summary}`;
  }
  criteria[NONE] = "None of these occupations describes the job's main work";
  const state = { title: input.title.trim(), employer: input.employer };
  return {
    candidates,
    request: {
      state: excerpt ? { ...state, description: excerpt } : state,
      questions: { occupation: choice(OCCUPATION_INSTRUCTIONS, criteria) },
    },
  };
}

export interface OccupationDecision {
  classified: NonNullable<JobClassifications["occupation"]>;
  /** Jev's top choice before gating: a code or "none". */
  choice: string;
  outcome: GateOutcome;
}

/** Checks Jev's answer against the proposed codes and applies the occupation gate. */
export function gateOccupation(
  candidates: readonly OccupationCandidate[],
  answers: JevAnswers,
): OccupationDecision {
  const labels: [string, ...string[]] = [
    NONE,
    ...candidates.map((candidate) => candidate.code),
  ];
  const answer = choiceAnswerSchema(labels).parse(answers["occupation"]);
  const outcome = gate(answer.confidence, JOB_DECISION_GATES.occupation);
  const picked = candidates.find(
    (candidate) => candidate.code === answer.choice,
  );
  return {
    classified: {
      value:
        outcome === "accept" && picked
          ? { code: picked.code, title: picked.title }
          : null,
      confidence: answer.confidence,
    },
    choice: answer.choice,
    outcome,
  };
}

/**
 * Proposes and asks Jev (cached through `decide`). Undefined when no O*NET
 * title matches the posting title; null when there is no runner and nothing
 * cached.
 */
export async function codeOccupation(
  input: OccupationInput,
  options: { run: JevRunner | null; cache?: ExtractionCache; stats?: JevStats },
): Promise<OccupationDecision | null | undefined> {
  const proposal = occupationRequest(input);
  if (!proposal) {
    return undefined;
  }
  const answers = await decide(proposal.request, options);
  return answers === null ? null : gateOccupation(proposal.candidates, answers);
}

// ━━━ Refresh ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface JobOccupationReport {
  /** Jobs whose title matched some O*NET title, and those that matched none. */
  proposed: number;
  unmatched: number;
  coded: number;
  /** Jev chose "none of these" past the gate. */
  none: number;
  /** No runner and no cached answer: the previous snapshot's occupation was kept. */
  kept: number;
  failed: number;
  failureSamples: string[];
  calls: number;
  cacheHits: number;
  inputTokens: number;
  outputTokens: number;
  wallMs: number;
  gates: Record<GateOutcome, number>;
  /** Accepted codes by 2018 SOC major group ("15"), plus how many are tech jobs. */
  majorGroups: Record<string, number>;
  techJobs: number;
}

/**
 * Codes every job with a title. Like the other classifications, the cache
 * is keyed on the request, so an unchanged posting reuses its answer; a job
 * with no runner and nothing cached, or whose call fails, keeps the
 * occupation it had last snapshot.
 */
export async function refreshJobOccupations(
  jobs: readonly PublishedJob[],
  previousJobs: readonly PublishedJob[],
  options: { run: JevRunner | null; cache?: ExtractionCache },
): Promise<{ jobs: PublishedJob[]; report: JobOccupationReport }> {
  const started = Date.now();
  const stats = emptyJevStats();
  const report: JobOccupationReport = {
    proposed: 0,
    unmatched: 0,
    coded: 0,
    none: 0,
    kept: 0,
    failed: 0,
    failureSamples: [],
    calls: 0,
    cacheHits: 0,
    inputTokens: 0,
    outputTokens: 0,
    wallMs: 0,
    gates: { accept: 0, unsure: 0, reject: 0 },
    majorGroups: {},
    techJobs: 0,
  };
  const previousById = new Map(
    previousJobs.map((job) => [job.id, job.classified.occupation] as const),
  );
  const withOccupation = (
    job: PublishedJob,
    occupation: JobClassifications["occupation"],
  ): PublishedJob => ({
    ...job,
    classified: { ...job.classified, occupation },
  });

  const results = await mapLimited(
    jobs,
    MAX_OCCUPATIONS_IN_FLIGHT,
    async (job) => {
      const previous = previousById.get(job.id) ?? job.classified.occupation;
      if (!job.title?.trim()) {
        return withOccupation(job, previous);
      }
      try {
        const decision = await codeOccupation(occupationInput(job), {
          run: options.run,
          cache: options.cache,
          stats,
        });
        if (decision === undefined) {
          report.unmatched += 1;
          return withOccupation(job, null);
        }
        report.proposed += 1;
        if (decision === null) {
          report.kept += 1;
          return withOccupation(job, previous);
        }
        report.gates[decision.outcome] += 1;
        const code = decision.classified.value?.code;
        if (code) {
          report.coded += 1;
          const group = majorGroup(code);
          report.majorGroups[group] = (report.majorGroups[group] ?? 0) + 1;
          report.techJobs += isTechOccupation(code) ? 1 : 0;
        } else if (decision.choice === NONE && decision.outcome === "accept") {
          report.none += 1;
        }
        return withOccupation(job, decision.classified);
      } catch (error) {
        report.failed += 1;
        if (report.failureSamples.length < 20) {
          report.failureSamples.push(
            `${job.id}: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
        return withOccupation(job, previous);
      }
    },
  );

  Object.assign(report, stats);
  report.wallMs = Date.now() - started;
  return { jobs: results, report };
}

const MAX_OCCUPATIONS_IN_FLIGHT = 20;
