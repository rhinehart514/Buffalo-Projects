import type {
  Question,
  Questions,
  SystemOneRequest,
  SystemOneResult,
} from "@typesafe-ai/sdk";
import { vi } from "vitest";

import type { JevRunner } from "@/services/jev";

/**
 * What a fake Jev answers for one named question: a yes probability for a
 * noul, a label for a choice, a rubric level for a score. Unlisted questions
 * get a confident "no", the first label, or level 0.
 */
export type FakeJevAnswers = Record<string, number | string>;

function answer(question: Question, given: number | string | undefined) {
  switch (question.type) {
    case "noul":
      return { type: "noul", noul: typeof given === "number" ? given : 0.02 };
    case "choice": {
      const labels = Object.keys(question.criteria);
      const chosen = typeof given === "string" ? given : labels[0]!;
      return {
        type: "choice",
        choice: chosen,
        confidence: 0.95,
        probabilities: Object.fromEntries(
          labels.map((label) => [
            label,
            label === chosen ? 0.95 : 0.05 / (labels.length - 1),
          ]),
        ),
      };
    }
    case "score": {
      const level = typeof given === "number" ? given : 0;
      return {
        type: "score",
        score: level,
        confidence: 0.9,
        legend: { ...question.criteria },
        probabilities: Object.fromEntries(
          question.criteria.map((_, index) => [
            index,
            index === level ? 0.9 : 0,
          ]),
        ),
      };
    }
  }
}

/**
 * A runner that answers from `answers(request)`, recording every request so a
 * test can assert what Jev was asked.
 */
export function fakeJev(
  answers: (
    request: SystemOneRequest<Questions>,
  ) => FakeJevAnswers = () => ({}),
) {
  return vi.fn(async (request: SystemOneRequest<Questions>) => {
    const given = answers(request);
    return {
      model: "jev-fake",
      usage: { input_tokens: 100, output_tokens: 10 },
      answers: Object.fromEntries(
        Object.entries(request.questions).map(([name, question]) => [
          name,
          answer(question, given[name]),
        ]),
      ),
    } as unknown as SystemOneResult<Questions>;
  }) as unknown as JevRunner & ReturnType<typeof vi.fn>;
}
