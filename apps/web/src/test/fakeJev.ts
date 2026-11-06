import type { Questions, SystemOneRequest } from "@typesafe-ai/sdk";
import { vi } from "vitest";

import type { CachedJsonValue } from "@/services/groundedExtraction";
import type { JevRunner } from "@/services/jev";

/**
 * A Jev stand-in for tests: `answer` maps a request to its answers, and the
 * returned spy records every request that reached the "network".
 */
export function fakeJev(
  answer: (request: SystemOneRequest<Questions>) => CachedJsonValue,
) {
  const run = vi.fn(async (request: SystemOneRequest<Questions>) => ({
    model: "jev-test",
    usage: { input_tokens: 100, output_tokens: 5 },
    answers: answer(request),
  }));
  // SAFETY: This test adapter deliberately supplies response fixtures to the
  // production validators; the SDK’s question-dependent labels are checked there.
  return { run: run as JevRunner, calls: run };
}

export function noulAnswer(value: number) {
  return { type: "noul", noul: value };
}

export function scoreAnswer(value: number, criteria?: readonly string[]) {
  const result = {
    type: "score",
    score: value,
    confidence: 0.9,
    probabilities: criteria
      ? Object.fromEntries(
          criteria.map((_, index) => [index, index === value ? 0.9 : 0]),
        )
      : { 0: 0, 1: 0, 2: 0, 3: 0 },
  };
  return criteria ? { ...result, legend: { ...criteria } } : result;
}

export function choiceAnswer<const L extends string>(
  labels: readonly L[],
  chosen: L,
  confidence = 0.9,
) {
  return {
    type: "choice",
    choice: chosen,
    confidence,
    probabilities: Object.fromEntries(
      labels.map((label) => [
        label,
        label === chosen ? confidence : (1 - confidence) / (labels.length - 1),
      ]),
    ),
  };
}

/**
 * A Jev that says yes to every yes/no, picks `choices[key]` where given, and
 * otherwise the first option of every choice.
 */
export function agreeableJev(choices: Record<string, string> = {}) {
  return fakeJev((request) =>
    Object.fromEntries(
      Object.entries(request.questions).map(([key, question]) => [
        key,
        question.type === "noul"
          ? noulAnswer(1)
          : question.type === "choice"
            ? choiceAnswer(
                Object.keys(question.criteria),
                choices[key] ?? Object.keys(question.criteria)[0]!,
              )
            : scoreAnswer(1),
      ]),
    ),
  );
}
