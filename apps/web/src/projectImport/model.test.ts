import { projectCheckSchema } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import type { ImportedProject } from "./github";
import { gridToChecks, verdictFor } from "./gridSeed";
import {
  checkOpacity,
  defaultChoice,
  gridIdOf,
  leadingFailures,
  needsYou,
  workProjectIdOf,
} from "./model";
import { importedStage } from "./productState";

function project(overrides: Partial<ImportedProject> = {}): ImportedProject {
  return {
    fullName: "me/app",
    name: "app",
    owner: "me",
    ownerIsOrg: false,
    private: false,
    description: null,
    topics: [],
    languages: [],
    liveUrl: "https://app.example.org",
    liveUrlSource: "homepage",
    liveStatus: 200,
    lastDeploy: null,
    deployHistory: [],
    iconUrl: null,
    lastCommit: null,
    pushedAt: "2026-10-28T00:00:00Z",
    commits30d: 3,
    commitsCapped: false,
    agentCommits30d: 0,
    activeDays30d: 2,
    people: ["me"],
    agents: [],
    stage: "live",
    findings: [],
    ...overrides,
  };
}

describe("defaultChoice", () => {
  it("shows what the owner works on and hides someone else's or dead repos", () => {
    expect(defaultChoice(project(), "me").show).toBe(true);
    expect(
      defaultChoice(project({ owner: "noah", people: ["noah"] }), "me").show,
    ).toBe(false);
    expect(
      defaultChoice(
        project({ commits30d: 0, liveStatus: null, liveUrl: null }),
        "me",
      ).show,
    ).toBe(false);
    // Org work on a hosted subdomain starts off; on its own domain, or already checked, it starts on.
    const orgSite = { owner: "agency", ownerIsOrg: true };
    expect(
      defaultChoice(
        project({ ...orgSite, liveUrl: "https://client-site.vercel.app" }),
        "me",
      ).show,
    ).toBe(false);
    expect(
      defaultChoice(
        project({ ...orgSite, liveUrl: "https://puckapi.com" }),
        "me",
      ).show,
    ).toBe(true);
    expect(
      defaultChoice(project({ ...orgSite, liveUrl: null }), "me", true).show,
    ).toBe(true);
  });
});

describe("needsYou", () => {
  it("names a failing run of deploys and a dead address, and skips hidden projects", () => {
    const items = needsYou(
      [
        project({
          fullName: "me/rr",
          name: "RodentRadar",
          deployHistory: ["f", "f", "f", "s"],
        }),
        project({
          fullName: "me/reb",
          liveUrl: "https://reb.vercel.app",
          liveStatus: 404,
        }),
        project({ fullName: "noah/x", liveStatus: 500 }),
      ],
      (p) => ({ show: p.fullName !== "noah/x" }),
    );
    expect(items.map((item) => item.text)).toEqual([
      "RodentRadar's production deploys have failed 3 in a row.",
      "reb.vercel.app returns 404.",
    ]);
    expect(items.map((item) => item.label)).toEqual([
      "Last 3 deploys failed",
      "Site is down (404)",
    ]);
    expect(items[1]?.host).toBe("reb.vercel.app");
    expect(leadingFailures(["s", "f"])).toBe(0);
  });
});

describe("checks", () => {
  it("fades with age and goes grey past 30 days", () => {
    const now = new Date("2026-10-28T00:00:00Z");
    expect(checkOpacity({ runAt: "2026-10-28T00:00:00Z" }, now)).toBe(1);
    expect(checkOpacity({ runAt: "2026-10-13T00:00:00Z" }, now)).toBeLessThan(
      0.8,
    );
    expect(checkOpacity({ runAt: "2026-09-01T00:00:00Z" }, now)).toBe(0.35);
  });

  it("never counts a per-deploy Vercel preview address as Live", () => {
    const now = Date.parse("2026-11-13T18:00:00Z");
    expect(
      importedStage(
        project({
          liveUrl: "https://contha-demo-1wmd50mm5-strelva.vercel.app",
        }),
        now,
      ).stage,
    ).not.toBe("live");
    expect(
      importedStage(project({ liveUrl: "https://puckcast.vercel.app" }), now)
        .stage,
    ).toBe("live");
    expect(
      importedStage(
        project({ liveUrl: "https://sports-analytics-psi.vercel.app" }),
        now,
      ).stage,
    ).toBe("live");
  });
});

describe("grid seed", () => {
  it("pulls short verdicts out of the Automation Grid's free text", () => {
    expect(
      verdictFor("buyers", "50% buy (10/20); cabins/landlords 2-for-2"),
    ).toMatchObject({
      verdict: "50% buy",
      value: 0.5,
      tone: "yes",
      simulated: true,
    });
    expect(
      verdictFor("board", "FUND WITH CONDITIONS 3-0, avg 6.3/10"),
    ).toMatchObject({ verdict: "Fund if", tone: "if", value: 0.63 });
    expect(verdictFor("board", "FUND IF 2-1, avg 5.3 - gate")).toMatchObject({
      verdict: "Fund if 2–1",
    });
    expect(
      verdictFor("pricing", "keep $295 as-is; raise pro to $35/mo"),
    ).toMatchObject({ verdict: "Keep $295 as-is" });
    expect(
      verdictFor("economics", "85% contribution, BE 0.12 sales/mo"),
    ).toMatchObject({ verdict: "85% margin", value: 0.85 });
    expect(
      verdictFor(
        "rivals",
        "gap confirmed: self-serve activity monitoring is empty",
      ),
    ).toMatchObject({ verdict: "Gap confirmed", tone: "yes" });
  });

  it("maps only done cells for known repos into valid checks", () => {
    const checks = gridToChecks(
      {
        projects: [
          { slug: "rodentradar", next_step: "First money ask to a pilot" },
        ],
        cellMap: {
          "rodentradar|consumer": {
            slug: "rodentradar",
            analysis: "consumer",
            status: "done",
            result: "50% buy (10/20)",
            note: "",
            updated_at: "2026-10-22T10:00:00.000Z",
          },
          "rodentradar|swarm": {
            slug: "rodentradar",
            analysis: "swarm",
            status: "na",
            result: "",
            note: "",
            updated_at: "2026-10-20T10:00:00.000Z",
          },
          "other|consumer": {
            slug: "other",
            analysis: "consumer",
            status: "done",
            result: "10% buy",
            note: "",
            updated_at: "2026-10-22T10:00:00.000Z",
          },
        },
        reportMap: {
          "rodentradar|consumer": { id: 17, at: "2026-10-22T10:00:00.000Z" },
        },
      },
      { rodentradar: "rhinehart514/RodentRadar" },
    );
    expect(checks).toHaveLength(1);
    expect(projectCheckSchema.parse(checks[0])).toMatchObject({
      repo: "rhinehart514/RodentRadar",
      analysis: "buyers",
      source: "Automation Grid, report 17",
      nextStep: "First money ask to a pilot",
    });
  });
});

describe("Work Project ids", () => {
  const state = {
    workProjectIds: { "me/app": "w1", "link/named-idea": "w2" },
  };

  it("finds each way from the other", () => {
    expect(workProjectIdOf(state, "link/named-idea")).toBe("w2");
    expect(gridIdOf(state, "w1")).toBe("me/app");
    expect(workProjectIdOf(state, "me/other")).toBeUndefined();
    expect(gridIdOf(state, "w3")).toBeUndefined();
  });

  it("reads a state that never stored any", () => {
    expect(workProjectIdOf({}, "me/app")).toBeUndefined();
    expect(gridIdOf({}, "w1")).toBeUndefined();
  });
});
