import type { Questions, SystemOneRequest } from "@typesafe-ai/sdk";
import { vi } from "vitest";

import type { JevRunner } from "@/services/jev";

/**
 * A Jev stand-in for tests: `answer` maps a request to its answers, and the
 * returned spy records every request that reached the "network".
 */
export function fakeJev(
  answer: (request: SystemOneRequest<Questions>) => Record<string, unknown>,
) {
  const run = vi.fn(async (request: SystemOneRequest<Questions>) => ({
    model: "jev-test",
    usage: { input_tokens: 100, output_tokens: 5 },
    answers: answer(request),
  }));
  return { run: run as unknown as JevRunner, calls: run };
}

export function noulAnswer(value: number) {
  return { type: "noul", noul: value };
}

export function scoreAnswer(value: number) {
  return {
    type: "score",
    score: value,
    confidence: 0.9,
    probabilities: { 0: 0, 1: 0, 2: 0, 3: 0 },
  };
}

export function choiceAnswer<const L extends string>(
  labels: readonly L[],
  chosen: L,
) {
  return {
    type: "choice",
    choice: chosen,
    confidence: 0.9,
    probabilities: Object.fromEntries(
      labels.map((label) => [
        label,
        label === chosen ? 0.9 : 0.1 / (labels.length - 1),
      ]),
    ),
  };
}
