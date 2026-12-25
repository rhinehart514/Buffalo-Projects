import { beforeEach, describe, expect, it, vi } from "vitest";
import type { z } from "zod";

import { createPublicMapSearchHandler } from "./handler";
import {
  PublicSearchResponseSchema,
  type PublicSearchRequestSchema,
} from "@/search/searchContract";
import type { PublicMapItem } from "@/search/types";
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
const count = vi.fn(async () => undefined);
const POST = createPublicMapSearchHandler({
  enforceRateLimit,
  getItems,
  jev,
  record,
  count,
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

  it("counts a search that missed by listed topics, and not its follow-ups or crawlers", async () => {
    const search = (
      body: { clarified?: { workMode: string } },
      headers: Record<string, string> = {},
    ) =>
      createPublicMapSearchHandler({
        enforceRateLimit,
        getItems,
        jev: () => ({ run: null, spendBudget }),
        record,
        count,
      })(
        new Request("http://localhost/api/map/search", {
          method: "POST",
          headers: {
            "user-agent": "Google",
            "sec-fetch-mode": "cors",
            ...headers,
          },
          body: JSON.stringify({ query: "remote welding jobs", ...body }),
        }),
      );
    expect((await search({})).status).toBe(200);
    expect(count.mock.calls).toEqual([
      [
        expect.any(Request),
        "site",
        [
          {
            kind: "job",
            outcome: "none",
            terms: expect.arrayContaining(["work-remote"]),
          },
        ],
      ],
    ]);

    await search({ clarified: { workMode: "remote" } });
    await search({}, { "user-agent": "Googlebot/2.1" });
    expect(count).toHaveBeenCalledOnce();
    expect(record).toHaveBeenCalledTimes(3);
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

  describe("time words and free events", () => {
    const [template] = getItems();
    const event = (
      id: string,
      date: string,
      topics: string[],
      more: Partial<PublicMapItem> = {},
    ): PublicMapItem => ({
      ...template!,
      kind: "event",
      id: `event:${id}`,
      title: `${id} day`,
      summary: "Open to all.",
      date,
      topics,
      ...more,
    });
    // Wednesday; the weekend is December 26 and 27.
    const ask = async (
      body: z.input<typeof PublicSearchRequestSchema>,
      items: PublicMapItem[],
    ) => {
      const response = await createPublicMapSearchHandler({
        enforceRateLimit,
        getItems: () => items,
        jev: () => ({ run: null, spendBudget }),
        record,
        now: () => new Date("2026-12-23T12:00:00-05:00"),
      })(
        new Request("http://localhost/api/map/search", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      );
      return PublicSearchResponseSchema.parse(await response.json());
    };
    const ids = (body: { results: { id: string }[] }) =>
      body.results.map((result) => result.id);
    const query = "free with my kids this weekend";
    const priced = event("museum", "2026-12-26", ["family"]);
    const later = event("later", "2027-01-09", ["family", "free"]);

    it("returns only events inside the weekend that say they are free", async () => {
      const body = await ask({ query }, [
        event("craft", "2026-12-26", ["family", "free"]),
        priced,
        later,
      ]);

      expect(ids(body)).toEqual(["event:craft"]);
      expect(body.query).toBe(query);
      expect(body.when).toEqual({
        from: "2026-12-26",
        to: "2026-12-27",
        label: "this weekend",
      });
      expect(body.free).toContain("organizer says they are free");
      expect(body.filters.words).not.toContain("weekend");
      expect(body.interpretation).toContain(query);
    });

    it("says none is stated free, and offers the rest in one step", async () => {
      const none = await ask({ query }, [priced, later]);

      expect(none.results).toEqual([]);
      expect(none.free).toContain("No matching event says it is free. 1 other");
      expect(none.relaxations).toEqual([
        { id: "when", label: "This weekend", count: 1 },
        { id: "free", label: "Free", count: 1 },
      ]);

      const paid = await ask({ query, removed: ["free"] }, [priced, later]);
      expect(ids(paid)).toEqual(["event:museum"]);
      expect(paid.free).toBeUndefined();
    });

    it("moves the window when a follow-up names another time", async () => {
      const body = await ask(
        {
          query: "what about next weekend?",
          history: [
            { query: "family events this weekend", interpretation: "" },
          ],
        },
        [priced, event("sled", "2027-01-02", ["family"])],
      );

      expect(ids(body)).toEqual(["event:sled"]);
    });

    it("dates a series by the day that fits", async () => {
      const body = await ask({ query: "events this weekend" }, [
        event("yoga", "2026-12-24", [], {
          occurrenceDates: ["2026-12-24", "2026-12-26"],
        }),
      ]);

      expect(body.results).toMatchObject([
        { id: "event:yoga", date: "2026-12-26", when: null },
      ]);
    });

    it("matches topic words as text when nothing is filed under them", async () => {
      const body = await ask({ query: "music this weekend" }, [
        event("choir", "2026-12-27", [], {
          summary: "Live music for everyone",
        }),
        priced,
      ]);

      expect(ids(body)).toEqual(["event:choir"]);
    });

    it("sets no window on a search for jobs, and keeps a shift as a word", async () => {
      const dated = await ask({ query: "warehouse jobs this week" }, []);
      expect(dated.when).toBeUndefined();
      expect(dated.filters.words).toEqual(["warehouse"]);

      const shift = await ask({ query: "weekend warehouse jobs" }, []);
      expect(shift.filters.words).toContain("weekend");

      // Naming the role is asking for the job, with no "job" said.
      const role = await ask({ query: "software engineer today" }, []);
      expect(role.when).toBeUndefined();
      expect(role.criteria.map(({ value }) => value)).not.toContain("Events");
    });
  });
});
