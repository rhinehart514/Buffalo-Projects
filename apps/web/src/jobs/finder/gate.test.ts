import { describe, expect, it, vi } from "vitest";

import type { CollectorResult } from "../collectors/types";
import { jobSourcePolicy } from "../sourceRegistry";
import type { RawJobPosting } from "../types";
import type { SourceObservation } from "../accuracy/sourceRead";

import {
  gateCandidate,
  namesEmployer,
  approvedCareersPages,
  needsApproval,
  type GateDeps,
  type SourceDefinition,
} from "./gate";

const NOW = new Date("2026-12-25T12:00:00.000Z");

function definition(
  overrides: {
    id?: string;
    organization?: string;
    collector?: SourceDefinition["collector"];
  } = {},
): SourceDefinition {
  return {
    source: {
      sourceId: overrides.id ?? "acme-widgets-recruiting-paylocity-com",
      organization: overrides.organization ?? "Acme Widgets",
      sourceUrl: "https://recruiting.paylocity.com/recruiting/jobs/All/x",
      sourceTier: "canonical-employer",
      sector: "manufacturing",
      geography: "Buffalo, Erie County",
      platform: "Paylocity",
    },
    collector: overrides.collector ?? {
      adapter: "paylocity-board",
      boardUrl:
        "https://recruiting.paylocity.com/recruiting/jobs/All/11111111-1111-1111-1111-111111111111",
    },
    policy: {
      automatic: true,
      authoritative: true,
      localInventory: false,
      wnyCompany: true,
    },
  };
}

function posting(id: string, location = "Buffalo, NY"): RawJobPosting {
  return {
    externalId: id,
    title: `Machinist ${id}`,
    employer: "Acme Widgets",
    url: `https://recruiting.paylocity.com/jobs/${id}`,
    applicationUrl: `https://recruiting.paylocity.com/jobs/${id}`,
    location,
    description: "Acme Widgets is hiring a machinist to run our lathes.",
    opportunityKind: "job",
  };
}

function collected(
  jobs: RawJobPosting[],
  extra: Partial<CollectorResult> = {},
): CollectorResult {
  return {
    jobs,
    status: "complete",
    partial: false,
    truncated: false,
    httpStatus: 200,
    pagesFetched: 1,
    detailFailures: [],
    goneDetails: [],
    failures: [],
    ...extra,
  };
}

function open(title: string): SourceObservation {
  return {
    kind: "posting",
    applyLinkBroken: false,
    posting: {
      via: "json-ld",
      titles: [title],
      location: null,
      employmentType: null,
      postedOn: null,
      payAmounts: [],
      descriptionChars: 500,
    },
  };
}

function deps(
  result: CollectorResult,
  overrides: Partial<GateDeps> = {},
): GateDeps {
  return {
    registered: [],
    collect: () => Promise.resolve(result),
    readPosting: (job) =>
      Promise.resolve(open(`Machinist ${job.url?.split("/").at(-1)}`)),
    readBoardText: () => Promise.resolve("Acme Widgets careers"),
    now: NOW,
    ...overrides,
  };
}

describe("the gate", () => {
  it("does not call a board empty when its postings name another company", async () => {
    const verdict = await gateCandidate(
      definition(),
      deps(collected([], { evidence: { sourceTotal: 8, noPostingCount: 8 } })),
    );
    expect(verdict.outcome).toBe("review");
    expect(verdict.reasons.join(" ")).toContain("name another company");
  });

  it("passes a board whose postings match their pages, and leaves no policy behind", async () => {
    const verdict = await gateCandidate(
      definition(),
      deps(collected([posting("1"), posting("2")])),
    );
    expect(verdict.outcome).toBe("pass");
    expect(verdict).toMatchObject({
      collected: 2,
      wnyPostings: 2,
      sampled: 2,
      verified: 2,
    });
    expect(verdict.jobs[0]?.quote).toContain("run our lathes");
    expect(jobSourcePolicy(definition().source.sourceId)).toBeUndefined();
  });

  it.each([
    ["an opted-out employer", definition({ organization: "Floe" }), []],
    [
      "a board already read",
      definition({ id: "new-id", organization: "Other Name" }),
      [definition()],
    ],
    [
      "a paused source",
      definition(),
      [
        {
          ...definition(),
          paused: { pausedOn: "2026-10-23", reason: "robots.txt" },
        },
      ],
    ],
  ])("fails %s without reading anything", async (_, candidate, registered) => {
    const collect = vi.fn();
    const verdict = await gateCandidate(
      candidate,
      deps(collected([]), { registered, collect }),
    );
    expect(verdict.outcome).toBe("fail");
    expect(collect).not.toHaveBeenCalled();
  });

  it("fails a board with no opening in Western New York", async () => {
    const verdict = await gateCandidate(
      definition(),
      deps(collected([posting("1", "Austin, TX")])),
    );
    expect(verdict.outcome).toBe("fail");
    expect(verdict.reasons.join(" ")).toContain("Western New York");
  });

  it("fails a robots refusal", async () => {
    const verdict = await gateCandidate(
      definition(),
      deps(
        collected([], {
          status: "failed",
          failures: [
            {
              kind: "listing",
              code: "robots_disallowed",
              message: "robots.txt on x.com disallows /jobs",
              httpStatus: null,
              url: null,
              externalId: null,
            },
          ],
        }),
      ),
    );
    expect(verdict.outcome).toBe("fail");
  });

  it("asks a person when nothing names the employer", async () => {
    const verdict = await gateCandidate(
      definition({ organization: "Zenith Foods" }),
      deps(collected([posting("1")])),
    );
    expect(verdict.outcome).toBe("review");
  });

  it("registers a healthy empty board", async () => {
    const verdict = await gateCandidate(definition(), deps(collected([])));
    expect(verdict.outcome).toBe("pass");
    expect(verdict.reasons[0]).toContain("Healthy board");
  });

  it("fails postings their own pages say closed", async () => {
    const verdict = await gateCandidate(
      definition(),
      deps(collected([posting("1"), posting("2")]), {
        readPosting: () =>
          Promise.resolve({
            kind: "closed",
            evidence: "http-404",
            detail: "404",
            applyLinkBroken: false,
          }),
      }),
    );
    expect(verdict.outcome).toBe("fail");
  });

  it("sends careers-page sources to a person until fifty are approved", () => {
    const careers = (id: number) =>
      definition({
        id: `careers-${id}`,
        collector: {
          adapter: "careers-page",
          pageUrl: `https://${id}.example/careers`,
        },
      });
    const approved = Array.from({ length: 50 }, (_, index) => careers(index));
    expect(
      needsApproval(careers(99), approvedCareersPages(approved.slice(0, 49))),
    ).toBe(true);
    expect(needsApproval(careers(99), approvedCareersPages(approved))).toBe(
      false,
    );
    expect(needsApproval(definition(), 0)).toBe(false);
  });

  it("matches a name however it is spelled", () => {
    const named = definition({ organization: "LandPro Equipment, LLC" });
    expect(namesEmployer("Work at Land Pro", named)).toBe(false);
    expect(namesEmployer("Join LandPro Equipment today", named)).toBe(true);
    expect(
      namesEmployer("P&A Group", definition({ organization: "P&A Group" })),
    ).toBe(true);
  });
});
