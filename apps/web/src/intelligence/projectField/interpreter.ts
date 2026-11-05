import "server-only";

import { z } from "zod";

import {
  compileProjectField,
  MOVE_TIMINGS,
  PROJECT_FIELD_FITS,
  type CompileProjectFieldInput,
  type CompiledProjectField,
  type MoveTiming,
  type ProjectFieldCandidate,
  type ProjectFieldInterpretation,
} from "@/intelligence/projectField/compiler";
import {
  choice,
  choiceAnswerSchema,
  choiceFromEnum,
  decide,
  mapLimited,
  score,
  ScoreAnswerSchema,
  type JevRunner,
} from "@/services/jev";

/** Fit plus "unrelated": a candidate Jev files as unrelated is left out. */
export const FIT_CHOICES = [...PROJECT_FIELD_FITS, "unrelated"] as const;

const PROJECT_FIELD_QUESTIONS = {
  fit: choiceFromEnum(
    "How does `record` relate to `work`, the project a person described?",
    FIT_CHOICES,
    {
      direct:
        "The record is squarely about the work: the same problem, field, or skill.",
      supporting:
        "The record helps the work indirectly: a related skill, network, market, or resource.",
      conditional:
        "The record could help only if something the record does not state turns out to be true.",
      unrelated: "The record has nothing to do with the work.",
    },
  ),
  impact: score(
    "If `record` fits `work`, how much could it move the work forward?",
    [
      "A small step at most.",
      "It could help noticeably.",
      "It could change what the work can do or who it reaches.",
    ],
  ),
  effort: score(
    "How much effort would it take the person to look into `record`?",
    [
      "Little: reading a page or attending once.",
      "Some: preparation or a few hours.",
      "A lot: a significant commitment of time or preparation.",
    ],
  ),
};

/**
 * The reviewed thresholds. A candidate is matched when Jev's fit is not
 * "unrelated" and has at least `fit` confidence. Impact and effort are Jev's
 * expected scores on a 0 to 2 rubric, shown as low, medium, or high at these
 * cut points. Not calibrated on labeled intents: set from a live probe (see
 * docs/typed-ingestion/entries/pages-no-openai.md) to show less rather than
 * more.
 */
export const PROJECT_FIELD_GATE = {
  fit: 0.6,
  rating: { high: 1.4, medium: 0.7 },
} as const;

/** Days until a dated record happens or closes, bucketed by code. */
export const TIMING_DAYS = { now: 14, soon: 60 } as const;

const MAX_MOVES = 3;

const AnswersSchema = z.object({
  fit: choiceAnswerSchema(FIT_CHOICES),
  impact: ScoreAnswerSchema,
  effort: ScoreAnswerSchema,
  capability: z.object({ choice: z.string() }).optional(),
});

function rating(value: number): "high" | "medium" | "low" {
  if (value >= PROJECT_FIELD_GATE.rating.high) {
    return "high";
  }
  return value >= PROJECT_FIELD_GATE.rating.medium ? "medium" : "low";
}

/**
 * Timing is arithmetic on the record's own date, so code does it: Jev reads
 * dates poorly. An opening with no stated deadline can close at any time.
 */
export function recordTiming(
  candidate: ProjectFieldCandidate,
  today: string,
): MoveTiming {
  const date =
    candidate.payload.kind === "event"
      ? (candidate.payload.record.upcomingDate ??
        candidate.payload.record.startDate)
      : candidate.payload.record.deadline;
  const at = date ? Date.parse(date) : Number.NaN;
  if (Number.isNaN(at)) {
    return candidate.payload.kind === "job" ? "soon" : "watch";
  }
  const days = (at - Date.parse(today)) / 86_400_000;
  if (days <= TIMING_DAYS.now) {
    return "now";
  }
  return days <= TIMING_DAYS.soon ? "soon" : "watch";
}

export type ProjectFieldModelInput = Omit<
  CompileProjectFieldInput,
  "interpretation"
>;

/** What Jev reads about one candidate: the work and the record's own facts. */
export function projectFieldRequest(
  work: string,
  candidate: ProjectFieldCandidate,
) {
  // With one capability there is nothing to choose.
  const questions =
    candidate.capabilities.length > 1
      ? {
          ...PROJECT_FIELD_QUESTIONS,
          capability: choice(
            "Which of these is the most useful way to look into `record` for `work`?",
            Object.fromEntries(
              candidate.capabilities.map((item) => [item.id, item.label]),
            ),
          ),
        }
      : PROJECT_FIELD_QUESTIONS;
  return {
    state: {
      work,
      record: {
        kind: candidate.moduleId === "jobs" ? "job opening" : "event",
        name: candidate.label,
        summary: candidate.summary,
        facts: Object.fromEntries(
          candidate.facts.map((fact) => [fact.label, fact.value]),
        ),
      },
    },
    questions,
  };
}

/**
 * Asks Jev once per candidate, then code decides: matches from the fit gate,
 * and at most three moves ordered by expected impact, then timing, then
 * expected effort. Every string a person sees is fixed copy for these values.
 */
export async function interpretProjectField(
  input: ProjectFieldModelInput,
  run: JevRunner,
): Promise<ProjectFieldInterpretation> {
  const answers = await mapLimited(input.candidates, 6, async (candidate) => ({
    candidate,
    parsed: AnswersSchema.parse(
      await decide(projectFieldRequest(input.contextSummary, candidate), {
        run,
      }),
    ),
  }));

  const today = input.generatedAt.slice(0, 10);
  const matches: ProjectFieldInterpretation["matches"][number][] = [];
  const moves: {
    move: ProjectFieldInterpretation["moves"][number];
    order: [impact: number, timing: number, effort: number];
  }[] = [];
  for (const { candidate, parsed } of answers) {
    const fit = parsed.fit.choice;
    if (fit === "unrelated" || parsed.fit.confidence < PROJECT_FIELD_GATE.fit) {
      continue;
    }
    const evidenceSourceIds = candidate.evidence.map((item) => item.sourceId);
    matches.push({ candidateId: candidate.id, fit, evidenceSourceIds });
    const capabilityId =
      parsed.capability?.choice ?? candidate.capabilities[0]?.id;
    if (!capabilityId) {
      continue;
    }
    const timing = recordTiming(candidate, today);
    moves.push({
      move: {
        candidateId: candidate.id,
        capabilityId,
        impact: rating(parsed.impact.score),
        effort: rating(parsed.effort.score),
        timing,
        evidenceSourceIds,
      },
      order: [
        -parsed.impact.score,
        MOVE_TIMINGS.indexOf(timing),
        parsed.effort.score,
      ],
    });
  }
  moves.sort((left, right) => {
    const index = left.order.findIndex(
      (value, position) => value !== right.order[position],
    );
    return index < 0 ? 0 : left.order[index]! - right.order[index]!;
  });
  // A supplied comparative change is shown when its subject matched.
  const matched = new Set(matches.map((match) => match.candidateId));
  return {
    matches,
    meaningfulChanges: input.changes
      .filter((change) => matched.has(change.subjectCandidateId))
      .map((change) => ({
        changeId: change.id,
        evidenceSourceIds: change.evidenceSourceIds,
      })),
    moves: moves.slice(0, MAX_MOVES).map(({ move }) => move),
  };
}

/**
 * Produce a stateless personalized read model. Raw context and Jev's answers
 * are not retained here; choosing Project continuity is a separate operation.
 */
export async function interpretAndCompileProjectField(
  input: ProjectFieldModelInput,
  run: JevRunner,
): Promise<CompiledProjectField> {
  return compileProjectField({
    ...input,
    interpretation: await interpretProjectField(input, run),
  });
}
