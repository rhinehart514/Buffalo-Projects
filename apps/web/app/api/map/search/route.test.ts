import { beforeEach, describe, expect, it, vi } from "vitest";

import { createPublicMapSearchHandler } from "./handler";
import { PublicSearchResponseSchema } from "@/map/searchContract";
import { fakeJevAnswers } from "@/test/fakeJevAnswers";

const enforceRateLimit = vi.fn().mockResolvedValue({ allowed: true });
const run = fakeJevAnswers((request) =>
  "goal" in request.questions
    ? { goal: "make", beginnerFriendly: 0.95, layer_event: 0.95 }
    : { result_0: 4, topic_0: 0.9 },
);
const spendBudget = vi.fn(async () => true);
const jev = vi.fn(() => ({ run, spendBudget }));
const getItems = () => [
  {
    id: "event:build-night",
    kind: "event",
    title: "Beginner build night",
    organization: "Hosted by Makers Buffalo",
    summary: "For beginners learning to build.",
    locationLabel: "Buffalo",
    facts: ["Thursday", "Buffalo"],
    sourceName: "Makers Buffalo",
    sourceUrl: "https://example.com/event",
    detailPath: "/events/build-night",
    image: null,
    markerImage: null,
    date: "2026-09-01",
    freshnessLabel: "Host-published event",
    geometry: null,
  },
];
const record = vi.fn();
const POST = createPublicMapSearchHandler({
  enforceRateLimit,
  getItems,
  jev,
  record,
});

describe("POST /api/map/search", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns ranked, source-bounded matches and visible criteria", async () => {
    enforceRateLimit.mockResolvedValueOnce({
      allowed: true,
      limit: 10,
      remaining: 9,
      reset: 2_000_000_000_000,
    });
    const response = await POST(
      new Request("http://localhost/api/map/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: "beginner build event",
          layers: ["event"],
        }),
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.mode).toBe("jev");
    expect(body.goal).toBe("make");
    expect(PublicSearchResponseSchema.safeParse(body).success).toBe(true);
    expect(body.results[0]).toMatchObject({
      kind: "event",
      id: "event:build-night",
      relevance: { score: 1, confidence: 0.9 },
      checks: [
        {
          criterion: "beginner",
          label: "Beginner-friendly",
          status: "met",
          basis: "posting",
        },
        {
          criterion: "topic",
          label: "Topic fit",
          status: "met",
          basis: "judged",
        },
      ],
    });
    expect(jev).toHaveBeenCalledWith(expect.any(Request));
    expect(spendBudget).toHaveBeenCalledTimes(1);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("X-RateLimit-Remaining")).toBe("9");
    // An answered Ask is search demand.
    expect(record).toHaveBeenCalledWith(
      expect.any(Request),
      expect.objectContaining({
        surface: "ask",
        query: "beginner build event",
        resultCount: 1,
        vocabulary: expect.any(Set),
      }),
    );
  });

  it("passes bounded conversation history to interpretation", async () => {
    await POST(
      new Request("http://localhost/api/map/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: "what about remote ones?",
          layers: ["job"],
          history: [
            {
              query: "entry-level software jobs",
              interpretation: "Entry-level software work",
            },
          ],
        }),
      }),
    );

    expect(run.mock.calls[0]![0].state).toEqual({
      request: "what about remote ones?",
      earlierTurns: [
        {
          query: "entry-level software jobs",
          interpretation: "Entry-level software work",
        },
      ],
    });
  });

  it("applies a clarified answer and answers locally without a key", async () => {
    const localHandler = createPublicMapSearchHandler({
      enforceRateLimit,
      getItems,
      jev: () => ({ run: null, spendBudget }),
    });

    const response = await localHandler(
      new Request("http://localhost/api/map/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: "build night",
          clarified: { resultType: "event" },
        }),
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.mode).toBe("local");
    expect(body.filters.resultTypes).toEqual(["event"]);
    expect(body.clarification).toBeNull();
    expect(body.results[0].id).toBe("event:build-night");
    expect(spendBudget).not.toHaveBeenCalled();
  });

  it("rejects an unknown clarification answer", async () => {
    const response = await POST(
      new Request("http://localhost/api/map/search", {
        method: "POST",
        body: JSON.stringify({
          query: "jobs",
          clarified: { workMode: "sometimes" },
        }),
      }),
    );

    expect(response.status).toBe(400);
  });

  it("rejects missing and oversized queries", async () => {
    const missing = await POST(
      new Request("http://localhost/api/map/search", {
        method: "POST",
        body: JSON.stringify({ query: "" }),
      }),
    );
    const oversized = await POST(
      new Request("http://localhost/api/map/search", {
        method: "POST",
        body: JSON.stringify({ query: "x".repeat(241) }),
      }),
    );

    expect(missing.status).toBe(400);
    expect(oversized.status).toBe(400);
    expect(run).not.toHaveBeenCalled();
  });

  it("rejects an oversized request before parsing it", async () => {
    const response = await POST(
      new Request("http://localhost/api/map/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": "5000",
        },
        body: JSON.stringify({ query: "jobs", junk: "x".repeat(4_900) }),
      }),
    );

    expect(response.status).toBe(413);
    expect(run).not.toHaveBeenCalled();
  });
});
