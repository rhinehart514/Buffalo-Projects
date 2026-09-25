import type { Questions, SystemOneRequest } from "@typesafe-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { buildLocalSearchIntent, rankPublicMapItems } from "./publicSearch";
import {
  interpretPublicSearchQuery,
  RERANK,
  rerankPublicSearchMatches,
  resolveFollowUp,
  searchPublicMap,
  type PublicSearchJev,
} from "./publicSearchJev";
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
    noDegreeRequired: false,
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

/** Rubric levels for the rerank call, keyed by result title. */
function judge(levels: Partial<Record<string, number>>) {
  return (request: SystemOneRequest<Questions>): FakeJevAnswers =>
    Object.fromEntries(
      Object.entries(request.questions).flatMap(([name, question]) => {
        const parsed = ResultQuestionSchema.safeParse(question);
        const level = parsed.success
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
  const retrieved = rankPublicMapItems(items, intent, ["job"]);

  it("blends Jev relevance with the deterministic score", async () => {
    const run = fakeJevAnswers(judge({ Acme: 2, Beta: 4, Gamma: 3 }));

    const reranked = await rerankPublicSearchMatches(
      items,
      retrieved,
      intent,
      run,
    );

    expect(reranked.map((match) => match.id)).toEqual([
      "organization:Beta",
      "organization:Gamma",
      "organization:Acme",
    ]);
    const beta = reranked[0]!;
    const deterministic = retrieved.find((match) => match.id === beta.id)!;
    expect(beta.relevance).toEqual({ score: 1, confidence: 0.9 });
    expect(beta.score).toBe(
      Math.round(
        100 *
          (RERANK.jevWeight * 1 +
            (1 - RERANK.jevWeight) * (deterministic.score / 100)),
      ),
    );
    // Level 2 of 4 is 0.5: a partial fit, flagged as a gap.
    expect(reranked[2]!.gaps[0]).toBe("Judged a partial fit for the request");
  });

  it("puts rejected results behind everything Jev did not judge", async () => {
    const many = Array.from({ length: RERANK.pool + 1 }, (_, index) =>
      employer(`Dev ${index}`, [opening(`dev-${index}`, "Software developer")]),
    );
    const levels = Object.fromEntries(
      many.map((item, index) => [item.title, index === 0 ? 0 : 3]),
    );
    const run = fakeJevAnswers(judge(levels));

    const reranked = await rerankPublicSearchMatches(
      many,
      rankPublicMapItems(many, intent, ["job"]),
      intent,
      run,
    );

    expect(reranked).toHaveLength(RERANK.pool + 1);
    expect(reranked.at(-2)).toMatchObject({
      id: `organization:Dev ${RERANK.pool}`,
      relevance: null,
    });
    expect(reranked.at(-1)).toMatchObject({
      id: "organization:Dev 0",
      relevance: { score: 0 },
      gaps: ["Judged unrelated to the request"],
    });
  });

  it("sends each result's published facts and the interpretation as state", async () => {
    const run = fakeJevAnswers();

    await rerankPublicSearchMatches(items, retrieved, intent, run);

    const request = vi.mocked(run).mock.calls[0]![0];
    expect(request.state).toMatchObject({ request: "software jobs" });
    const first = request.questions["result_0"]!;
    expect(first.type).toBe("score");
    expect(first.instructions).toMatchObject({
      result: {
        kind: "job",
        openings: [expect.objectContaining({ workMode: expect.any(String) })],
      },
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

  it("keeps one-concept matches that precise recall drops", () => {
    const precise = rankPublicMapItems(events, intent, ["event"]);
    const broad = rankPublicMapItems(events, intent, ["event"], 40, "broad");

    expect(precise.map((match) => match.id)).toEqual(["event:2"]);
    expect(broad.map((match) => match.id)).toEqual(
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

    const reranked = await rerankPublicSearchMatches(
      events,
      rankPublicMapItems(events, intent, ["event"]),
      intent,
      run,
      rankPublicMapItems(events, intent, ["event"], 40, "broad"),
    );

    expect(reranked.map((match) => match.id)).toEqual(["event:2", "event:0"]);
    expect(reranked[1]).toMatchObject({
      why: expect.arrayContaining(["Judged a fit for the request"]),
      gaps: ["Judged a partial fit for the request"],
    });
    const asked = vi.mocked(run).mock.calls[0]![0].questions;
    expect(Object.keys(asked)).toHaveLength(3);
  });
});

describe("searchPublicMap", () => {
  it("interprets and judges with one budget unit, then applies the limit", async () => {
    const jev = jevWith((request) =>
      "goal" in request.questions
        ? {}
        : judge({ Gamma: 4, Acme: 2, Beta: 2 })(request),
    );

    const result = await searchPublicMap(
      { query: "software jobs", history: [], layers: ["job"], limit: 1 },
      items,
      jev,
    );

    expect(result.mode).toBe("jev");
    expect(jev.spendBudget).toHaveBeenCalledTimes(1);
    expect(jev.run).toHaveBeenCalledTimes(2);
    expect(result.matches.map((match) => match.id)).toEqual([
      "organization:Gamma",
    ]);
  });

  it("returns the deterministic order without Jev", async () => {
    const result = await searchPublicMap(
      { query: "software jobs", history: [], layers: ["job"], limit: 10 },
      items,
      { run: null, spendBudget: async () => true },
    );

    expect(result.mode).toBe("local");
    expect(result.matches).toEqual(retrievedFor("software jobs"));
    expect(result.matches.every((match) => match.relevance === null)).toBe(
      true,
    );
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
    expect(result.matches.every((match) => match.relevance === null)).toBe(
      true,
    );
  });
});

function retrievedFor(query: string) {
  return rankPublicMapItems(items, buildLocalSearchIntent(query), ["job"]);
}
