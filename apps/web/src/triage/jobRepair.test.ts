import { describe, expect, it, vi } from "vitest";

import { repairSource, type RepairDeps } from "./jobRepair";
import type { TriageCase } from "./reports";

import type { GateResult, SourceDefinition } from "@/jobs/finder/gate";
import type { Probe } from "@/jobs/finder/live";

const current: SourceDefinition = {
  source: {
    sourceId: "acme",
    organization: "Acme",
    sourceUrl: "https://jobs.acme.example/list",
    geography: "Buffalo",
  },
  collector: {
    adapter: "nfta-job-notices",
    listUrl: "https://jobs.acme.example/list",
  },
  policy: { automatic: true },
};

function failed(reason: string): TriageCase {
  return {
    pipeline: "jobs",
    sourceId: "acme",
    organization: "Acme",
    collector: "x",
    status: "failed",
    observed: 0,
    published: 0,
    previous: 0,
    lastSuccessfulAt: null,
    failureText: [reason],
    failures: [],
  };
}

const verdict: GateResult = {
  outcome: "review",
  reasons: ["Passed."],
  collected: 1,
  wnyPostings: 1,
  sampled: 1,
  verified: 1,
  checkedAt: "2026-12-25T00:00:00.000Z",
  jobs: [],
};

function deps(seen: Probe, overrides: Partial<RepairDeps> = {}): RepairDeps {
  return {
    definitions: [current],
    probe: () => Promise.resolve(seen),
    detect: () =>
      Promise.resolve({
        status: "candidate",
        candidate: {
          source: {
            sourceId: "acme-new",
            organization: "Acme Inc",
            sourceUrl: "https://acme.example/jobs",
          },
          collector: {
            adapter: "careers-page",
            pageUrl: "https://acme.example/jobs",
          },
          policy: {},
        },
      }),
    gate: () => Promise.resolve(verdict),
    ...overrides,
  };
}

describe("repair", () => {
  it.each([
    "x.wd5.myworkdayjobs.com answered with a Cloudflare bot challenge (HTTP 429); not fetching /x",
    "robots.txt on jobs.acme.example disallows /list",
  ])("never probes a wall: %s", async (reason) => {
    const probe = vi.fn();
    const repair = await repairSource(
      failed(reason),
      deps({ kind: "answers" }, { probe }),
    );
    expect(repair.action).toBe("needs-employer");
    expect(probe).not.toHaveBeenCalled();
  });

  it("waits out an address that does not exist", async () => {
    const repair = await repairSource(
      failed(
        "robots.txt on x could not be read (request failed: fetch failed)",
      ),
      deps({ kind: "no-address" }),
    );
    expect(repair.action).toBe("wait");
  });

  it("proposes the new board under the old source id", async () => {
    const repair = await repairSource(
      failed("request failed with HTTP 404"),
      deps({ kind: "moved", to: "https://acme.example/jobs" }),
    );
    expect(repair.action).toBe("proposed");
    expect(repair.proposal?.definition.source).toMatchObject({
      sourceId: "acme",
      organization: "Acme",
      sourceUrl: "https://acme.example/jobs",
    });
  });

  it("leaves a held drop to the second look", async () => {
    const repair = await repairSource(
      failed("suspicious drop (postings 73 to 43); kept the previous postings"),
      deps({ kind: "answers" }),
    );
    expect(repair.action).toBe("second-look");
  });
});
