// @vitest-environment node

import { afterEach, describe, expect, it, vi } from "vitest";

import { agentSearches } from "./agentSearches";
import type { DemandReport } from "./contracts";
import {
  FinishedSearchSchema,
  LOOKED_FOR_KINDS,
  MAX_SEARCH_TERMS,
  OTHER_TERM,
  searchOutcome,
  type FinishedSearch,
} from "./lookedFor";
import { aggregateLookedFor } from "./lookedForReport";
import {
  countedTerms,
  createSearchCounter,
  SearchMissDaySchema,
  type SearchMissDay,
} from "./lookedForStore";
import { publicSearchGaps, searchGapsOptions } from "./publicGaps";
import { filterTerm, termIds, termLabel, termsNamedIn } from "./terms";

import { EVENT_TOPICS } from "@/events/topics";
import { FUNDING_KINDS } from "@/funding/contracts";
import {
  SEARCH_EMPLOYMENT_TYPES,
  SEARCH_SECTORS,
  SEARCH_WORK_MODES,
} from "@/queries/searchVocabulary";
import type { PublicSearchFilters } from "@/search/searchContract";

afterEach(() => vi.unstubAllEnvs());

const PRIVATE_TEXT = [
  "Maria Gonzalez-Whitfield",
  "maria.g@example.com 716-555-0142",
  "my husband was arrested and I was diagnosed with lupus",
  "eviction 1420 Seneca St apt 3",
];

describe("the list a search is counted under", () => {
  it("has ids safe as stored field names, each once", () => {
    for (const kind of LOOKED_FOR_KINDS) {
      const ids = termIds(kind);
      expect(ids.length, kind).toBeGreaterThan(5);
      expect(new Set(ids).size, kind).toBe(ids.length);
      for (const id of ids) {
        expect(id).toMatch(/^[a-z0-9-]+$/u);
        expect(id).not.toBe(OTHER_TERM);
      }
    }
  });

  it("names every typed filter a search tool takes", () => {
    const jobs = [
      ...SEARCH_SECTORS.map((value) => filterTerm("sector", value)),
      ...SEARCH_WORK_MODES.map((value) => filterTerm("work", value)),
      ...SEARCH_EMPLOYMENT_TYPES.map((value) => filterTerm("type", value)),
    ];
    for (const id of jobs) {
      expect(termLabel("job", id), id).toBeTruthy();
    }
    for (const { slug } of EVENT_TOPICS) {
      expect(termLabel("event", filterTerm("topic", slug)), slug).toBeTruthy();
    }
    for (const kind of FUNDING_KINDS) {
      expect(termLabel("funding", filterTerm("kind", kind)), kind).toBeTruthy();
    }
  });

  it.each([
    ["job", "remote nursing jobs", ["sector-healthcare", "work-remote"]],
    ["job", "WELDER apprentice", ["sector-construction-trades"]],
    ["job", "part time warehouse", ["type-part-time"]],
    ["funding", "microloan for a restaurant", ["kind-loan"]],
    ["organization", "nonprofits", ["sector-nonprofit-community"]],
  ] as const)("reads %s search %j", (kind, text, ids) => {
    expect(termsNamedIn(kind, text)).toEqual(expect.arrayContaining([...ids]));
  });

  it("keeps nothing of a name, an address or someone's trouble", () => {
    for (const kind of LOOKED_FOR_KINDS) {
      for (const text of PRIVATE_TEXT) {
        const terms = termsNamedIn(kind, text);
        const listed = new Set([...termIds(kind), OTHER_TERM]);
        expect(terms.every((id) => listed.has(id))).toBe(true);
      }
    }
    expect(termsNamedIn("job", PRIVATE_TEXT[0]!)).toEqual([OTHER_TERM]);
    expect(termsNamedIn("event", PRIVATE_TEXT[1]!)).toEqual([OTHER_TERM]);
  });

  it("caps the terms of one search", () => {
    expect(
      termsNamedIn(
        "job",
        "nurse teacher welder driver cook banker lawyer solar",
      ),
    ).toHaveLength(MAX_SEARCH_TERMS);
  });
});

describe("counting a finished search", () => {
  const request = (headers: Record<string, string> = {}) =>
    new Request("https://buffaloprojects.com/mcp", { method: "POST", headers });
  const miss: FinishedSearch = {
    kind: "job",
    outcome: "none",
    terms: ["sector-healthcare"],
  };
  function counter(overrides: { configured?: () => boolean } = {}) {
    const write = vi.fn(async () => undefined);
    const warn = vi.fn();
    const count = createSearchCounter({
      configured: () => true,
      today: () => "2026-12-25",
      write,
      warn,
      ...overrides,
    });
    return { count, write, warn };
  }

  it("counts one or two results as few", () => {
    expect([0, 1, 2, 3].map(searchOutcome)).toEqual([
      "none",
      "few",
      "few",
      "found",
    ]);
  });

  it("adds each search to its day and channel, and nothing about who asked", async () => {
    const { count, write } = counter();
    await count(
      request({ "x-forwarded-for": "203.0.113.9", authorization: "Bearer k" }),
      "agent",
      [miss],
    );
    expect(write.mock.calls).toEqual([
      [{ day: "2026-12-25", channel: "agent", search: miss }],
    ]);
  });

  it.each([
    ["Global Privacy Control", { "sec-gpc": "1" }],
    ["Do Not Track", { dnt: "1" }],
    ["a declined choice", { "x-analytics-consent": "denied" }],
  ])("is off for %s", async (_, headers) => {
    const { count, write } = counter();
    await count(request(headers), "site", [miss]);
    expect(write).not.toHaveBeenCalled();
  });

  it("does nothing where storage isn't set up, and never throws", async () => {
    const off = counter({ configured: () => false });
    await off.count(request(), "site", [miss]);
    expect(off.write).not.toHaveBeenCalled();

    const broken = counter();
    broken.write.mockRejectedValue(new Error("unavailable"));
    await expect(
      broken.count(request(), "site", [miss]),
    ).resolves.toBeUndefined();
    expect(broken.warn).toHaveBeenCalledWith("unavailable");
  });

  it("drops an id that isn't on the list, so words can't be stored as one", () => {
    expect(countedTerms({ ...miss, terms: ["maria-gonzalez"] })).toEqual([
      OTHER_TERM,
    ]);
    expect(
      countedTerms({ ...miss, terms: ["maria-gonzalez", "work-remote"] }),
    ).toEqual(["work-remote"]);
    expect(countedTerms({ ...miss, outcome: "found" })).toEqual([]);
  });

  it("takes no field that could carry words", () => {
    expect(FinishedSearchSchema.safeParse(miss).success).toBe(true);
    expect(
      FinishedSearchSchema.safeParse({ ...miss, query: "maria" }).success,
    ).toBe(false);
  });
});

type Json =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly Json[]
  | { readonly [key: string]: Json };

describe("reading an agent's searches", () => {
  function searches(
    tool: string,
    args: Json,
    structuredContent: Json,
    { headers = {}, isError = false } = {},
  ) {
    const body = {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: tool, arguments: args },
    };
    return agentSearches(
      new Request("https://buffaloprojects.com/mcp", {
        method: "POST",
        headers,
      }),
      JSON.stringify(body),
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        result: { content: [], structuredContent, isError },
      }),
    );
  }
  const total = (totalMatching: number) => ({ pagination: { totalMatching } });

  it("reads a job search's words and filters as listed terms", () => {
    expect(
      searches(
        "search_jobs",
        { query: "remote rust", sector: "healthcare", employer: "Kaleida" },
        total(0),
      ),
    ).toEqual([
      {
        kind: "job",
        outcome: "none",
        terms: expect.arrayContaining(["sector-healthcare", "work-remote"]),
      },
    ]);
  });

  it("never carries an agent's words out", () => {
    for (const tool of [
      "search_jobs",
      "search_events",
      "search_funding",
      "find_organizations",
    ]) {
      for (const query of PRIVATE_TEXT) {
        const read = searches(
          tool,
          { query },
          { ...total(0), total: 0, results: [] },
        );
        expect(read, tool).toHaveLength(1);
        for (const { kind, terms } of read) {
          const listed = new Set([...termIds(kind), OTHER_TERM]);
          expect(terms.every((id) => listed.has(id))).toBe(true);
        }
      }
    }
  });

  it("counts a loosened search as one that found nothing", () => {
    expect(
      searches(
        "search_jobs",
        { query: "underwater welder" },
        { ...total(9), interpreted: { relaxed: { keptWords: ["welder"] } } },
      )[0]?.outcome,
    ).toBe("none");
  });

  it("reads funding, events and organizations by their own totals", () => {
    expect(searches("search_funding", { kind: "grant" }, { total: 2 })).toEqual(
      [{ kind: "funding", outcome: "few", terms: ["kind-grant"] }],
    );
    expect(searches("search_events", { topic: ["tech"] }, total(40))).toEqual([
      { kind: "event", outcome: "found", terms: [] },
    ]);
    // One organization is the one they wanted.
    expect(
      searches("find_organizations", { query: "43North" }, { results: [{}] })[0]
        ?.outcome,
    ).toBe("found");
    // A federal source that didn't answer says nothing about what's open.
    expect(
      searches(
        "find_funding_calls",
        { query: "energy" },
        { total: 0, coverage: { checkedAt: null } },
      ),
    ).toEqual([]);
  });

  it("reads find_what_matters by the filters it understood", () => {
    const filters: PublicSearchFilters = {
      goal: "find",
      resultTypes: ["job"],
      sectors: ["healthcare"],
      workModes: [],
      employmentTypes: [],
      entryLevel: false,
      noDegree: false,
      beginnerFriendly: false,
      minimumAnnualPay: null,
      words: ["nursing"],
      locations: [],
      excluded: [],
    };
    const ask = (results: Json[], limit?: number) =>
      searches(
        "find_what_matters",
        { query: "nursing work", limit },
        { filters, results },
      );
    expect(ask([])).toEqual([
      {
        kind: "job",
        outcome: "none",
        terms: ["sector-healthcare"],
      },
    ]);
    // Two of two asked for is a full list, not a short one.
    expect(ask([{}, {}], 2)[0]?.outcome).toBe("found");
    expect(ask([{}, {}])[0]?.outcome).toBe("few");
  });

  it.each([
    ["our own tools", { query: "nurse" }, { "x-buffalo-client": "mcp-eval" }],
    ["another page", { query: "nurse", offset: 20 }, {}],
    ["what's new since", { query: "nurse", newSince: "2026-12-01" }, {}],
    ["browsing with nothing asked", {}, {}],
    ["a filter by name only", { employer: "Kaleida" }, {}],
  ])("skips %s", (_, args, headers) => {
    expect(searches("search_jobs", args, total(0), { headers })).toEqual([]);
  });

  it("skips failed calls, other tools and what it can't read", () => {
    expect(
      searches("search_jobs", { query: "nurse" }, total(0), { isError: true }),
    ).toEqual([]);
    expect(searches("get_job", { query: "nurse" }, total(0))).toEqual([]);
    expect(searches("search_jobs", { query: "nurse" }, null)).toEqual([]);
    expect(
      agentSearches(new Request("https://x.test"), "not json", "nor this"),
    ).toEqual([]);
  });
});

const day = (overrides: Partial<SearchMissDay>): SearchMissDay =>
  SearchMissDaySchema.parse({
    day: "2026-12-01",
    kind: "job",
    channel: "site",
    searches: 5,
    ...overrides,
  });

describe("Looked for, not found", () => {
  it("adds up days by kind and says where the misses were made", () => {
    const [jobs, ...rest] = aggregateLookedFor([
      day({
        none: 2,
        few: 1,
        terms: { "sector-healthcare": { none: 2, few: 1 } },
      }),
      day({
        channel: "agent",
        searches: 4,
        none: 1,
        terms: {
          "sector-healthcare": { none: 1, few: 0 },
          other: { none: 1, few: 0 },
          "not-on-the-list": { none: 9, few: 0 },
        },
      }),
      day({
        day: "2026-12-02",
        few: 1,
        terms: { "sector-healthcare": { none: 0, few: 1 } },
      }),
    ]);
    expect(rest).toEqual([]);
    expect(jobs).toMatchObject({
      kind: "job",
      site: 10,
      agent: 4,
      none: 3,
      few: 2,
    });
    expect(jobs?.terms).toEqual([
      {
        id: "sector-healthcare",
        label: termLabel("job", "sector-healthcare"),
        none: 3,
        few: 2,
        site: 4,
        agent: 1,
        days: 2,
      },
      expect.objectContaining({ id: OTHER_TERM, none: 1, days: 1 }),
    ]);
  });
});

describe("the public version", () => {
  const term = (id: string, days: number, none: number, few = 0) => ({
    id,
    label: id,
    none,
    few,
    site: none + few,
    agent: 0,
    days,
  });
  const report = (terms: ReturnType<typeof term>[]): DemandReport => ({
    generatedAt: "2026-12-25T12:00:00.000Z",
    since: "2026-11-28",
    until: "2026-12-25",
    searches: 0,
    shapes: 0,
    classifier: "none",
    intents: [],
    gaps: [],
    zeroResultQueries: [
      { text: "welding apprenticeship", searches: 90, visitors: 30 },
    ],
    lookedFor: [{ kind: "job", site: 100, agent: 0, none: 80, few: 20, terms }],
  });

  it("shows a listed topic only past the floor, rounded down", () => {
    const { gaps } = publicSearchGaps(
      report([
        term("too-few-days", 4, 500),
        term("too-few-searches", 9, 9),
        term("just-enough", 5, 6, 4),
        term("plenty", 20, 47),
        term(OTHER_TERM, 28, 900),
      ]),
    );
    expect(
      gaps.map(({ term: id, searchesAtLeast }) => [id, searchesAtLeast]),
    ).toEqual([
      ["plenty", 40],
      ["just-enough", 10],
    ]);
  });

  it("never carries a search's words, and never calls searches people", () => {
    const shown = publicSearchGaps(report([term("plenty", 20, 47)]));
    expect(JSON.stringify(shown)).not.toContain("welding");
    expect(shown.note).toContain("does not count people");
    expect(Object.keys(shown.gaps[0] ?? {})).toEqual([
      "kind",
      "term",
      "label",
      "searchesAtLeast",
      "days",
    ]);
  });

  it("reads as empty before the first report", () => {
    expect(publicSearchGaps(null)).toMatchObject({ window: null, gaps: [] });
  });

  it("is off unless its gate is set to 1", () => {
    for (const value of ["", "0", "true"]) {
      vi.stubEnv("SEARCH_GAPS_OPEN", value);
      expect(searchGapsOptions()).toBeUndefined();
    }
    vi.stubEnv("SEARCH_GAPS_OPEN", "1");
    expect(searchGapsOptions()).toBeDefined();
  });
});
