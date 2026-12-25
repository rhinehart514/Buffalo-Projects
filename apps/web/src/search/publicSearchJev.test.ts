import type { Questions, SystemOneRequest } from "@typesafe-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { buildLocalSearchIntent, rankPublicMapItems } from "./publicSearch";
import {
  interpretPublicSearchQuery,
  RERANK,
  rerankPublicSearchHits,
  resolveFollowUp,
  searchPublicMap,
  spendPublicSearchBudget,
  type PublicSearchJev,
} from "./publicSearchJev";
import type { OrganizationResult } from "./searchContract";
import { checkHits, searchCatalog } from "./searchResults";
import type { PublicMapItem, PublicMapOpening } from "./types";

import { fakeJevAnswers, type FakeJevAnswers } from "@/test/fakeJevAnswers";

function opening(
  id: string,
  title: string,
  overrides: Partial<PublicMapOpening> = {},
): PublicMapOpening {
  return {
    id,
    title,
    description: null,
    detailPath: `/jobs/${id}`,
    sourceUrl: `https://example.com/${id}`,
    locationLabel: "Buffalo, NY",
    compensation: null,
    deadline: null,
    freshnessLabel: "Checked today",
    opportunityKind: "job",
    sector: "technology",
    workMode: "remote",
    employmentType: "full_time",
    annualMinimumPay: null,
    attributes: {
      workMode: {
        value: overrides.workMode === "hybrid" ? "hybrid" : "remote",
        basis: "posting",
        confidence: null,
      },
      degree: null,
      seniority: null,
    },
    builderFit: null,
    skills: [],
    ...overrides,
  };
}

function employer(id: string, openings: PublicMapOpening[]): PublicMapItem {
  return {
    id: `organization:${id}`,
    kind: "job",
    layers: ["job"],
    title: id,
    organization: `${openings.length} open roles`,
    summary: "Current source-verified openings.",
    locationLabel: "Buffalo, NY",
    facts: ["Buffalo, NY"],
    sourceName: id,
    sourceUrl: null,
    detailPath: `/jobs/employer/${id}`,
    image: null,
    markerImage: null,
    date: null,
    freshnessLabel: "Checked today",
    geometry: null,
    openings,
  };
}

const items: PublicMapItem[] = [
  employer("Acme", [opening("acme-dev", "Software developer")]),
  employer("Beta", [
    opening("beta-dev", "Junior software developer", { workMode: "hybrid" }),
  ]),
  employer("Gamma", [opening("gamma-dev", "Software support analyst")]),
];

const noHistory: never[] = [];

function jevWith(
  answers: (request: SystemOneRequest<Questions>) => FakeJevAnswers,
  budget = true,
) {
  const run = fakeJevAnswers(answers);
  const spendBudget = vi.fn(async () => budget);
  return { run, spendBudget } satisfies PublicSearchJev;
}

const ResultQuestionSchema = z.object({
  instructions: z.object({ result: z.object({ title: z.string() }) }),
});

/** Rubric levels for the rerank call, keyed by posting or listing title. */
function judge(levels: Partial<Record<string, number>>) {
  return (request: SystemOneRequest<Questions>): FakeJevAnswers =>
    Object.fromEntries(
      Object.entries(request.questions).flatMap(([name, question]) => {
        const parsed = ResultQuestionSchema.safeParse(question);
        const level =
          parsed.success && question.type === "score"
            ? levels[parsed.data.instructions.result.title]
            : undefined;
        return level === undefined ? [] : [[name, level]];
      }),
    );
}

describe("public search interpretation on Jev", () => {
  it("stays local without a key and never spends the budget", async () => {
    const spendBudget = vi.fn(async () => true);

    const result = await interpretPublicSearchQuery("AI events", noHistory, {
      run: null,
      spendBudget,
    });

    expect(result.mode).toBe("local");
    expect(result.intent.requestedLayers).toEqual(["event"]);
    expect(spendBudget).not.toHaveBeenCalled();
  });

  it("stays local once the daily budget is spent", async () => {
    const jev = jevWith(() => ({}), false);

    const result = await interpretPublicSearchQuery(
      "remote jobs",
      noHistory,
      jev,
    );

    expect(result.mode).toBe("local");
    expect(jev.run).not.toHaveBeenCalled();
  });

  it("asks one call built from the contract enums and gates each answer", async () => {
    const jev = jevWith(() => ({
      sector_technology: 0.93,
      sector_media: 0.75,
      workMode_remote: 0.91,
      employment_full_time: 0.6,
      layer_job: 0.97,
      entryLevel: 0.88,
      beginnerFriendly: 0.5,
      goal: "find",
    }));

    const { intent, mode } = await interpretPublicSearchQuery(
      "starter coding work from home",
      noHistory,
      jev,
    );

    expect(mode).toBe("jev");
    expect(jev.run).toHaveBeenCalledTimes(1);
    const request = vi.mocked(jev.run).mock.calls[0]![0];
    expect(request.state).toEqual({
      request: "starter coding work from home",
      earlierTurns: [],
    });
    expect(Object.keys(request.questions)).toEqual(
      expect.arrayContaining([
        "sector_training_apprenticeship",
        "workMode_hybrid",
        "employment_per_diem",
        "layer_place",
        "goal",
      ]),
    );
    expect(request.questions).not.toHaveProperty("sector_unknown");
    // 0.75 and 0.6 sit between reject and accept: unsure is never a filter.
    expect(intent.sectors).toEqual(["technology"]);
    expect(intent.workModes).toEqual(["remote"]);
    expect(intent.employmentTypes).toEqual([]);
    expect(intent.requestedLayers).toEqual(["job"]);
    expect(intent.entryLevel).toBe(true);
    // Unsure keeps the parser's reading of the words.
    expect(intent.beginnerFriendly).toBe(false);
    expect(intent.goal).toBe("find");
    expect(intent.summary).toBe("");
  });

  it("cannot add pay, places, or exclusions the person did not type", async () => {
    const jev = jevWith(() => ({ sector_healthcare: 0.95 }));

    const { intent } = await interpretPublicSearchQuery(
      "nursing jobs",
      noHistory,
      jev,
    );

    expect(intent.minimumAnnualPay).toBeNull();
    expect(intent.locations).toEqual([]);
    expect(intent.excludedTerms).toEqual([]);
    expect(intent.noDegree).toBe(false);
  });

  it("resolves a follow-up in code and lets Jev read the earlier turns", async () => {
    const jev = jevWith(() => ({
      workMode_hybrid: 0.9,
      workMode_remote: 0.05,
      sector_technology: 0.85,
      entryLevel: 0.9,
    }));
    const history = [
      {
        query: "entry level remote software jobs",
        interpretation: "Searching Jobs, software, Remote",
      },
    ];

    const { intent } = await interpretPublicSearchQuery(
      "what about hybrid ones?",
      history,
      jev,
    );

    expect(intent.query).toBe("what about hybrid ones?");
    expect(intent.semanticQuery).toBe(
      "entry level remote software jobs what about hybrid ones?",
    );
    // The parser sees both modes; Jev settles that hybrid replaced remote.
    expect(intent.workModes).toEqual(["hybrid"]);
    expect(intent.roleTerms).toContain("software");
    expect(vi.mocked(jev.run).mock.calls[0]![0].state).toMatchObject({
      earlierTurns: history,
    });
  });

  it("falls back to the parser when Jev fails or answers off-contract", async () => {
    const failing = jevWith(() => {
      throw new Error("timeout");
    });
    const malformed = jevWith(() => ({ goal: "browse" }));

    for (const jev of [failing, malformed]) {
      const result = await interpretPublicSearchQuery(
        "remote jobs",
        noHistory,
        jev,
      );
      expect(result.mode).toBe("local");
      expect(result.intent.workModes).toEqual(["remote"]);
    }
  });
});

describe("interpretation doubts", () => {
  it("reports unsure decisions that would change results", async () => {
    const jev = jevWith(() => ({
      layer_job: 0.5,
      layer_event: 0.4,
      workMode_hybrid: 0.55,
      entryLevel: 0.5,
    }));

    const { unsure } = await interpretPublicSearchQuery(
      "hybrid",
      noHistory,
      jev,
    );

    expect(unsure).toEqual(["resultType", "workMode", "entryLevel"]);
  });

  it("has no doubts when Jev is confident or the words settled it", async () => {
    const jev = jevWith(() => ({
      layer_job: 0.97,
      // Just under the filter gate: a typed work style this sure is a yes.
      workMode_remote: 0.79,
      entryLevel: 0.5,
    }));

    const { unsure } = await interpretPublicSearchQuery(
      "entry level remote software jobs",
      noHistory,
      jev,
    );

    // "entry level" was typed, so an unsure Jev leaves the words in charge.
    expect(unsure).toEqual([]);
  });

  it("never asks about a work style the person did not mention", async () => {
    // Live, Jev leans "on site" for any job request; that is not doubt.
    const jev = jevWith(() => ({ layer_job: 0.96, workMode_onsite: 0.47 }));

    const { unsure } = await interpretPublicSearchQuery(
      "nursing jobs",
      noHistory,
      jev,
    );

    expect(unsure).toEqual([]);
  });

  it("never doubts without Jev", async () => {
    const { unsure } = await interpretPublicSearchQuery("hybrid", noHistory, {
      run: null,
      spendBudget: async () => true,
    });

    expect(unsure).toEqual([]);
  });
});

describe("resolveFollowUp", () => {
  it("walks back through a chain of follow-ups to the search they refine", () => {
    expect(
      resolveFollowUp("only full time", [
        { query: "nursing jobs", interpretation: "" },
        { query: "what about remote ones?", interpretation: "" },
      ]),
    ).toBe("nursing jobs what about remote ones? only full time");
    expect(
      resolveFollowUp("welding classes", [
        { query: "nursing jobs", interpretation: "" },
      ]),
    ).toBeNull();
    expect(resolveFollowUp("what about those?", [])).toBeNull();
  });
});

describe("public search rerank on Jev", () => {
  const intent = buildLocalSearchIntent("software jobs");
  const catalog = searchCatalog(items);
  const retrieved = checkHits(
    catalog,
    rankPublicMapItems(items, intent, ["job"]),
    intent,
  );

  it("judges postings and blends Jev relevance with the deterministic score", async () => {
    const run = fakeJevAnswers(
      judge({
        "Software developer": 2,
        "Junior software developer": 4,
        "Software support analyst": 3,
      }),
    );

    const reranked = await rerankPublicSearchHits(
      catalog,
      retrieved,
      intent,
      run,
    );

    expect(reranked.map((hit) => hit.postingId)).toEqual([
      "beta-dev",
      "gamma-dev",
      "acme-dev",
    ]);
    const beta = reranked[0]!;
    const deterministic = retrieved.find(
      (hit) => hit.postingId === beta.postingId,
    )!;
    expect(beta.relevance).toEqual({ score: 1, confidence: 0.9 });
    expect(beta.score).toBe(
      Math.round(
        100 *
          (RERANK.jevWeight * 1 +
            (1 - RERANK.jevWeight) * (deterministic.score / 100)),
      ),
    );
  });

  it("puts rejected postings behind everything Jev did not judge", async () => {
    const many = Array.from({ length: RERANK.pool + 1 }, (_, index) =>
      employer(`Dev ${index}`, [
        opening(`dev-${index}`, `Software developer ${index}`),
      ]),
    );
    const levels = Object.fromEntries(
      many.map((_, index) => [
        `Software developer ${index}`,
        index === 0 ? 0 : 3,
      ]),
    );
    const manyCatalog = searchCatalog(many);

    const reranked = await rerankPublicSearchHits(
      manyCatalog,
      checkHits(manyCatalog, rankPublicMapItems(many, intent, ["job"]), intent),
      intent,
      fakeJevAnswers(judge(levels)),
    );

    expect(reranked).toHaveLength(RERANK.pool + 1);
    expect(reranked.at(-2)).toMatchObject({
      postingId: `dev-${RERANK.pool}`,
      relevance: null,
    });
    expect(reranked.at(-1)).toMatchObject({
      postingId: "dev-0",
      relevance: { score: 0 },
    });
  });

  it("judges at most a few postings from any one organization", async () => {
    const big = employer(
      "Hospital",
      Array.from({ length: 10 }, (_, index) =>
        opening(`nurse-${index}`, `Software nurse ${index}`),
      ),
    );
    const mixed = [big, ...items];
    const mixedCatalog = searchCatalog(mixed);
    const run = fakeJevAnswers();

    await rerankPublicSearchHits(
      mixedCatalog,
      checkHits(
        mixedCatalog,
        rankPublicMapItems(mixed, intent, ["job"]),
        intent,
      ),
      intent,
      run,
    );

    const asked = Object.values(vi.mocked(run).mock.calls[0]![0].questions);
    const judgedTitles = asked.flatMap((question) => {
      const parsed = ResultQuestionSchema.safeParse(question);
      return parsed.success && question.type === "score"
        ? [parsed.data.instructions.result.title]
        : [];
    });
    expect(
      judgedTitles.filter((title) => title.startsWith("Software nurse")),
    ).toHaveLength(RERANK.perOrganization);
    expect(judgedTitles).toEqual(
      expect.arrayContaining([
        "Software developer",
        "Software support analyst",
      ]),
    );
  });

  it("sends each posting's published facts and the interpretation", async () => {
    const run = fakeJevAnswers();

    await rerankPublicSearchHits(catalog, retrieved, intent, run);

    const request = vi.mocked(run).mock.calls[0]![0];
    expect(request.state).toMatchObject({ request: "software jobs" });
    const first = request.questions["result_0"]!;
    expect(first.type).toBe("score");
    expect(first.instructions).toMatchObject({
      result: {
        kind: "job posting",
        organization: expect.any(String),
        workMode: expect.any(String),
      },
    });
  });

  it("judges soft criteria nothing published settles, and topic fit", async () => {
    const entry = buildLocalSearchIntent("entry level software jobs");
    const hits = checkHits(
      catalog,
      rankPublicMapItems(items, entry, ["job"]),
      entry,
    );
    const run = fakeJevAnswers((request) =>
      Object.fromEntries(
        Object.keys(request.questions).map((name) => [
          name,
          name.startsWith("result_")
            ? 3
            : name.startsWith("entry-level_")
              ? 0.9
              : name.startsWith("topic_")
                ? 0.5
                : 0,
        ]),
      ),
    );

    const reranked = await rerankPublicSearchHits(catalog, hits, entry, run);

    const asked = Object.keys(vi.mocked(run).mock.calls[0]![0].questions);
    // "Junior" states the level, so only the other two postings are asked.
    expect(
      asked.filter((name) => name.startsWith("entry-level_")),
    ).toHaveLength(2);
    const acme = reranked.find((hit) => hit.postingId === "acme-dev")!;
    expect(acme.checks).toContainEqual({
      criterion: "entry-level",
      label: "Entry-level",
      status: "met",
      basis: "judged",
    });
    // An unsure topic judgment adds no chip.
    expect(acme.checks.map((check) => check.criterion)).not.toContain("topic");
    const beta = reranked.find((hit) => hit.postingId === "beta-dev")!;
    expect(beta.checks).toContainEqual({
      criterion: "entry-level",
      label: "Entry-level",
      status: "met",
      basis: "posting",
    });
  });
});

describe("broad recall", () => {
  const events: PublicMapItem[] = ["pitch", "founder", "pitch founder"].map(
    (words, index) => ({
      ...employer(`event-${index}`, []),
      id: `event:${index}`,
      kind: "event",
      layers: ["event"],
      title: `Buffalo ${words} night`,
      summary: "A monthly gathering.",
      openings: undefined,
    }),
  );
  const intent = buildLocalSearchIntent("founder pitch nights");
  const catalog = searchCatalog(events);

  it("keeps one-concept matches that precise recall drops", () => {
    const precise = rankPublicMapItems(events, intent, ["event"]);
    const broad = rankPublicMapItems(events, intent, ["event"], "broad");

    expect(precise.map((hit) => hit.itemId)).toEqual(["event:2"]);
    expect(broad.map((hit) => hit.itemId)).toEqual(
      expect.arrayContaining(["event:0", "event:1", "event:2"]),
    );
  });

  it("shows a widened candidate only when Jev judges it at least a partial fit", async () => {
    const run = fakeJevAnswers(
      judge({
        "Buffalo pitch founder night": 4,
        "Buffalo pitch night": 2,
        "Buffalo founder night": 1,
      }),
    );

    const reranked = await rerankPublicSearchHits(
      catalog,
      checkHits(catalog, rankPublicMapItems(events, intent, ["event"]), intent),
      intent,
      run,
      checkHits(
        catalog,
        rankPublicMapItems(events, intent, ["event"], "broad"),
        intent,
      ),
    );

    expect(reranked.map((hit) => hit.itemId)).toEqual(["event:2", "event:0"]);
    const asked = vi.mocked(run).mock.calls[0]![0].questions;
    expect(
      Object.keys(asked).filter((name) => name.startsWith("result_")),
    ).toHaveLength(3);
  });
});

describe("searchPublicMap", () => {
  const hospital = employer("Hospital", [
    opening("nurse-1", "Software nurse informaticist"),
    opening("nurse-2", "Software nurse trainer"),
    opening("chef", "Line cook"),
  ]);
  const catalogItems = [...items, hospital];

  it("groups matching postings under their organization with one budget unit", async () => {
    const jev = jevWith((request) =>
      "goal" in request.questions
        ? { layer_job: 0.95 }
        : judge({
            "Software nurse trainer": 4,
            "Software nurse informaticist": 3,
            "Software developer": 2,
            "Junior software developer": 2,
            "Software support analyst": 2,
          })(request),
    );

    const result = await searchPublicMap(
      { query: "software jobs", history: [], layers: ["job"], limit: 2 },
      catalogItems,
      jev,
    );

    expect(result.mode).toBe("jev");
    expect(jev.spendBudget).toHaveBeenCalledTimes(1);
    expect(jev.run).toHaveBeenCalledTimes(2);
    expect(result.results).toHaveLength(2);
    const first = result.results[0] as OrganizationResult;
    expect(first).toMatchObject({
      kind: "organization",
      id: "organization:Hospital",
      totalOpenings: 3,
      matchingOpenings: 2,
    });
    expect(first.postings.map((posting) => posting.id)).toEqual([
      "nurse-2",
      "nurse-1",
    ]);
    expect(first.relevance).toEqual({ score: 1, confidence: 0.9 });
    expect(result.filters).toMatchObject({
      resultTypes: ["job"],
      words: ["software"],
    });
    expect(result.clarification).toBeNull();
  });

  it("returns the deterministic order and code checks without Jev", async () => {
    const result = await searchPublicMap(
      {
        query: "remote software jobs",
        history: [],
        layers: ["job"],
        limit: 10,
      },
      items,
      { run: null, spendBudget: async () => true },
    );

    expect(result.mode).toBe("local");
    expect(result.clarification).toBeNull();
    const postings = result.results.flatMap((entry) =>
      entry.kind === "organization" ? entry.postings : [],
    );
    expect(postings.map((posting) => posting.id)).toEqual([
      "acme-dev",
      "gamma-dev",
    ]);
    expect(postings.every((posting) => posting.relevance === null)).toBe(true);
    expect(postings[0]!.checks).toEqual([
      {
        criterion: "sector",
        label: "Technology",
        status: "met",
        basis: "posting",
      },
      {
        criterion: "work-mode",
        label: "Remote",
        status: "met",
        basis: "posting",
      },
    ]);
  });

  it("keeps the deterministic order when the rerank call fails", async () => {
    let calls = 0;
    const jev: PublicSearchJev = {
      run: fakeJevAnswers(() => {
        calls += 1;
        if (calls > 1) {
          throw new Error("rerank down");
        }
        return {};
      }),
      spendBudget: async () => true,
    };

    const result = await searchPublicMap(
      { query: "software jobs", history: [], layers: ["job"], limit: 10 },
      items,
      jev,
    );

    expect(result.mode).toBe("jev");
    expect(result.results.every((entry) => entry.relevance === null)).toBe(
      true,
    );
  });

  const doubtful = () =>
    jevWith((request) =>
      "goal" in request.questions
        ? { layer_job: 0.5, layer_event: 0.5, workMode_hybrid: 0.9 }
        : {},
    );

  it("asks one fixed question when an unsure decision changes results", async () => {
    const result = await searchPublicMap(
      {
        query: "hybrid",
        history: [],
        layers: ["job", "event", "place"],
        limit: 10,
      },
      items,
      doubtful(),
    );

    expect(result.clarification).toEqual({
      id: "resultType",
      question: "Jobs or events?",
      options: [
        { value: "job", label: "Jobs" },
        { value: "event", label: "Events" },
        { value: "any", label: "Both" },
      ],
    });
  });

  it("skips a question whose answer the visible layers already settle", async () => {
    const result = await searchPublicMap(
      { query: "hybrid", history: [], layers: ["job"], limit: 10 },
      items,
      doubtful(),
    );

    expect(result.clarification).toBeNull();
  });

  it("applies a clarified answer as an explicit filter and stops asking", async () => {
    const result = await searchPublicMap(
      {
        query: "hybrid",
        history: [],
        layers: ["job", "event", "place"],
        limit: 10,
        clarified: { resultType: "job", workMode: "any" },
      },
      items,
      doubtful(),
    );

    expect(result.clarification).toBeNull();
    expect(result.filters.resultTypes).toEqual(["job"]);
    expect(result.filters.workModes).toEqual([]);
  });

  it("counts what each filter hides when nothing matches", async () => {
    const result = await searchPublicMap(
      {
        query: "software jobs paying $500,000",
        history: [],
        layers: ["job"],
        limit: 10,
      },
      items,
      jevWith(() => ({}), false),
    );

    expect(result.results).toEqual([]);
    expect(result.relaxations).toContainEqual({
      id: "pay",
      label: "$500,000+ disclosed",
      count: 3,
    });
  });

  it("runs without the filters a person removed", async () => {
    const search = {
      query: "hybrid",
      history: [],
      layers: ["job", "event", "place"] as const,
      limit: 10,
      clarified: { resultType: "job" as const },
    };
    const kept = await searchPublicMap(
      { ...search, layers: [...search.layers] },
      items,
      doubtful(),
    );
    expect(kept.filters.workModes).toEqual(["hybrid"]);

    const result = await searchPublicMap(
      { ...search, layers: [...search.layers], removed: ["work-mode"] },
      items,
      doubtful(),
    );

    expect(result.filters.workModes).toEqual([]);
    expect(result.filters.resultTypes).toEqual(["job"]);
    expect(result.criteria.map((criterion) => criterion.id)).not.toContain(
      "work-mode",
    );
  });
});

describe("spendPublicSearchBudget", () => {
  function outcome(allowed: boolean) {
    return {
      allowed,
      limit: 1,
      remaining: 0,
      resetEpochMs: 0,
      retryAfterSeconds: 0,
    };
  }

  it("spends the visitor budget, then the shared daily budget", async () => {
    const check = vi.fn(async () => outcome(true));
    await expect(spendPublicSearchBudget("ip:visitor", check)).resolves.toBe(
      true,
    );
    expect(check.mock.calls).toEqual([
      ["api.map-search-ai-day", "ip:visitor"],
      ["api.map-search-ai-global-day", "global"],
    ]);
  });

  it("falls back to local search once the shared budget is spent", async () => {
    const check = vi.fn(async (cls: string) =>
      outcome(cls === "api.map-search-ai-day"),
    );
    await expect(spendPublicSearchBudget("ip:visitor", check)).resolves.toBe(
      false,
    );
  });

  it("leaves the shared budget alone for a visitor over their own", async () => {
    const check = vi.fn(async () => outcome(false));
    await expect(spendPublicSearchBudget("ip:visitor", check)).resolves.toBe(
      false,
    );
    expect(check).toHaveBeenCalledTimes(1);
  });
});
