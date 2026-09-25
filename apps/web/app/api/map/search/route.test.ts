import { beforeEach, describe, expect, it, vi } from "vitest";

import { createPublicMapSearchHandler } from "./handler";
import { fakeJevAnswers } from "@/test/fakeJevAnswers";

const enforceRateLimit = vi.fn().mockResolvedValue({ allowed: true });
const run = fakeJevAnswers((request) =>
  "goal" in request.questions
    ? { goal: "make", beginnerFriendly: 0.95, layer_event: 0.95 }
    : { result_0: 4 },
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
const POST = createPublicMapSearchHandler({
  enforceRateLimit,
  getItems,
  jev,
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
    expect(body.matches[0].id).toBe("event:build-night");
    expect(body.matches[0].why.length).toBeGreaterThan(0);
    expect(body.matches[0].relevance).toEqual({ score: 1, confidence: 0.9 });
    expect(jev).toHaveBeenCalledWith(expect.any(Request));
    expect(spendBudget).toHaveBeenCalledTimes(1);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("X-RateLimit-Remaining")).toBe("9");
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
