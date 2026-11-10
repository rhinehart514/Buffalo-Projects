import { describe, expect, it } from "vitest";
import {
  interpretSearchRequest,
  judgeSearchCandidates,
} from "./searchJudgment";
import { judgeEventSearch } from "./eventSearchJudgment";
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
  it("uses only explicit event criteria and published facts for the Slack caller", async () => {
    const run = fakeJevAnswers((request) =>
      "goal" in request.questions
        ? { layer_event: 0.99 }
        : { result_0: 4, result_1: 0 },
    );
    const order = await judgeEventSearch(
      {
        topic: "tech",
        purpose: "meet-founders",
        from: "2026-11-09",
        to: "2026-11-15",
        limit: 3,
      },
      [
        {
          url: "https://example.org/a",
          date: "2026-11-10",
          title: "Tech founders meetup",
          sourceId: "source-a",
        },
        {
          url: "https://example.org/b",
          date: "2026-11-10",
          title: "Museum event",
          sourceId: "source-b",
        },
      ],
      run,
    );
    expect(order).toEqual(["https://example.org/a:2026-11-10"]);
    expect(run.mock.calls[0]?.[0].state).toEqual({
      request: "technology events meet founders",
      earlierTurns: [],
    });
  });
  it("does not call a provider for an empty candidate list", async () => {
    const run = fakeJevAnswers();
    expect(await judgeSearchCandidates({}, [], run)).toEqual([]);
    expect(run).not.toHaveBeenCalled();
  });
});

it("compares canonical public reference facts, never the misspelled request", async () => {
  const run = fakeJevAnswers((request) =>
    "goal" in request.questions ? { layer_event: 0.99 } : { result_0: 4 },
  );
  const reference = {
    id: "d62ddcdb-0faa-4da8-88ce-5a66c6ad9dee",
    sourceId: "wny-pulse" as const,
    title: "Buffalo Open Coffee Club",
    organizer: "Buffalo Open Coffee Club",
    description: "Morning networking for founders.",
    tags: ["Networking"],
  };
  const order = await judgeEventSearch(
    { topic: "networking", from: "2026-11-09", to: "2026-11-15", reference },
    [
      {
        title: "Another coffee meetup",
        date: "2026-11-10",
        url: "https://example.org/alternative",
      },
    ],
    run,
  );
  expect(order).toHaveLength(1);
  const body = JSON.stringify(run.mock.calls);
  expect(body).toContain("Buffalo Open Coffee Club");
  expect(body).not.toContain("oepn");
});
