import { beforeEach, describe, expect, it, vi } from "vitest";

import { createPublicMapSearchHandler } from "./handler";
import { buildLocalSearchIntent } from "@/map/publicSearch";

const enforceRateLimit = vi.fn().mockResolvedValue({ allowed: true });
const interpretQuery = vi.fn();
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
  interpretQuery,
});

describe("POST /api/map/search", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    interpretQuery.mockResolvedValue({
      intent: buildLocalSearchIntent("beginner build event"),
      mode: "ai",
    });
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
    expect(body.mode).toBe("ai");
    expect(body.goal).toBe("make");
    expect(body.matches[0].id).toBe("event:build-night");
    expect(body.matches[0].why.length).toBeGreaterThan(0);
    expect(interpretQuery).toHaveBeenCalledWith(
      "beginner build event",
      [],
      expect.any(Request),
    );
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

    expect(interpretQuery).toHaveBeenCalledWith(
      "what about remote ones?",
      [
        {
          query: "entry-level software jobs",
          interpretation: "Entry-level software work",
        },
      ],
      expect.any(Request),
    );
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
    expect(interpretQuery).not.toHaveBeenCalled();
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
    expect(interpretQuery).not.toHaveBeenCalled();
  });
});
