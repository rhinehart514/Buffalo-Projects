import { describe, expect, it } from "vitest";
import {
  interpretSearchRequest,
  judgeSearchCandidates,
} from "./searchJudgment";
import { fakeJevAnswers } from "@/test/fakeJevAnswers";

describe("shared search judgment", () => {
  it("settles typed interpretation independently of map objects", async () => {
    const run = fakeJevAnswers(() => ({
      layer_event: 0.99,
      sector_technology: 0.94,
    }));
    const result = await interpretSearchRequest(
      { request: "technology events", earlierTurns: [] },
      run,
    );
    expect(
      result.layers.find((value) => value.value === "event")?.outcome,
    ).toBe("accept");
    expect(
      result.sectors.find((value) => value.value === "technology")?.outcome,
    ).toBe("accept");
    expect(result.goal).toBe("find");
  });
  it("returns only validated judgments, never generated listing facts", async () => {
    const run = fakeJevAnswers(() => ({ result_0: 4, beginner_0: 0.9 }));
    const result = await judgeSearchCandidates(
      { request: "learn coding" },
      [
        {
          published: { title: "Coding workshop" },
          checks: [
            {
              id: "beginner",
              question: "Does it explicitly welcome beginners?",
            },
          ],
        },
      ],
      run,
    );
    expect(result).toEqual([
      { relevance: { score: 1, confidence: 0.9 }, checks: { beginner: 0.9 } },
    ]);
  });
  it("does not call a provider for an empty candidate list", async () => {
    const run = fakeJevAnswers();
    expect(await judgeSearchCandidates({}, [], run)).toEqual([]);
    expect(run).not.toHaveBeenCalled();
  });
});
