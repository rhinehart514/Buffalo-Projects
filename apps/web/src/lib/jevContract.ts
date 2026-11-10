// Pure TypeSafe question/answer contract. No credential lookup, client or network authority.
import {
  choice,
  noul,
  score,
  type EntryType,
  type Questions,
  type RequestOptions,
  type SystemOneRequest,
  type SystemOneResult,
} from "@typesafe-ai/sdk";
import { z } from "zod";
export { choice, noul, score };

/** Answers to any request, keyed by question name. */
export type JevAnswers = SystemOneResult<Questions>["answers"];

/**
 * The one call Jev makes; tests inject a fake with the same signature. Per-call
 * options (a deadline signal) layer over the options the runner was built with.
 */
export type JevRunner = <const Q extends Questions>(
  request: SystemOneRequest<Q>,
  options?: RequestOptions,
) => Promise<SystemOneResult<Q>>;

/**
 * A choice question whose labels are exactly a zod enum's options, so adding
 * an option to the record schema changes the question and its answer type.
 */
export function choiceFromEnum<const T extends readonly [string, ...string[]]>(
  instructions: EntryType,
  labels: T,
  describe: { readonly [K in T[number]]: string },
) {
  // SAFETY: `labels` is T, so each label is a T[number] key of `describe`,
  // and the entries cover exactly those keys.
  const criteria = Object.fromEntries(
    labels.map((label) => [label, describe[label as T[number]]]),
  ) as { [K in T[number]]: string };
  return choice(instructions, criteria);
}

const probability = z.number().min(0).max(1);

export const NoulAnswerSchema = z.object({
  type: z.literal("noul"),
  noul: probability,
});

export function choiceAnswerSchema<
  const T extends readonly [string, ...string[]],
>(labels: T) {
  return z.object({
    type: z.literal("choice"),
    choice: z.enum(labels),
    confidence: probability,
    probabilities: z.record(z.enum(labels), probability),
  });
}

export const ScoreAnswerSchema = z.object({
  type: z.literal("score"),
  score: z.number(),
  confidence: probability,
  probabilities: z.record(z.string(), probability),
});

/**
 * Where a probability lands relative to a decision's thresholds. Everything
 * between `reject` and `accept` is "unsure" and goes to a slower path (a
 * quote-checked LLM or a person), never straight to publication.
 */
export interface ConfidenceGate {
  accept: number;
  reject: number;
}

export type GateOutcome = "accept" | "unsure" | "reject";

export function gate(value: number, thresholds: ConfidenceGate): GateOutcome {
  if (value >= thresholds.accept) {
    return "accept";
  }
  return value <= thresholds.reject ? "reject" : "unsure";
}
