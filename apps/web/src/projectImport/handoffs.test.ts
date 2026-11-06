import { resultSchema } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import type { ImportedProject } from "./github";
import {
  agentSetupPrompt,
  handoffBrief,
  isSafeWebhookUrl,
} from "@/agentDelegation/repositoryHandoffs";

const project: ImportedProject = {
  fullName: "rhinehart514/RodentRadar",
  name: "RodentRadar",
  owner: "rhinehart514",
  ownerIsOrg: false,
  private: false,
  description: null,
  topics: [],
  languages: [],
  liveUrl: "https://rodentradar.vercel.app",
  liveUrlSource: "homepage",
  liveStatus: 200,
  lastDeploy: {
    environment: "Production",
    state: "failure",
    at: "2026-10-28T05:00:00Z",
  },
  deployHistory: ["f", "f", "s"],
  iconUrl: null,
  lastCommit: {
    sha: "e325d8e",
    message: "Merge #42",
    at: "2026-10-28T05:20:00Z",
    author: "rhinehart514",
  },
  pushedAt: "2026-10-28T05:20:00Z",
  commits30d: 49,
  commitsCapped: false,
  agentCommits30d: 14,
  activeDays30d: 11,
  people: ["rhinehart514"],
  agents: ["Claude"],
  stage: "live",
  findings: ["Last Production deploy failed (2026-10-28)"],
};

describe("handoffBrief", () => {
  it("gives a fix the problem, the facts, the limits and how to report", () => {
    const brief = handoffBrief({
      project,
      kind: "fix",
      problem: "RodentRadar's production deploys have failed 2 in a row.",
      reportUrl: "https://bp.test/r",
    });
    expect(brief).toContain("# Fix RodentRadar");
    expect(brief).toContain("failed 2 in a row");
    expect(brief).toContain("f f s");
    expect(brief).toContain("e325d8e");
    expect(brief).toContain("Never merge, deploy, publish");
    expect(brief).toContain("POST https://bp.test/r");
  });

  it("asks a check for a verdict it can report as a cell", () => {
    const brief = handoffBrief({
      project,
      kind: "check",
      analysis: "buyers",
      reportUrl: "https://bp.test/r",
    });
    expect(brief).toContain("Run the buyers check on RodentRadar");
    expect(brief).toContain('"analysis":"buyers"');
  });
});

describe("webhooks", () => {
  it("only posts to https on public hosts", () => {
    expect(isSafeWebhookUrl("https://hooks.example.com/bp")).toBe(true);
    for (const url of [
      "http://hooks.example.com",
      "https://localhost/x",
      "https://10.0.0.5/x",
      "https://[::1]/x",
      "https://u:p@x.com",
      "https://printer.local",
      "nope",
    ]) {
      expect(isSafeWebhookUrl(url)).toBe(false);
    }
  });
});

describe("agent setup", () => {
  it("tells any agent how to list, claim, follow and report", () => {
    const prompt = agentSetupPrompt({
      siteUrl: "https://buffaloprojects.com/",
      label: "Claudia",
    });
    expect(prompt).toContain(
      "GET https://buffaloprojects.com/api/project-import/handoffs?status=queued",
    );
    expect(prompt).toContain('{"agent":"Claudia"}');
    expect(prompt).toContain("BUFFALO_API_KEY");
  });

  it("accepts a result with a draft PR and rejects a bad url", () => {
    expect(
      resultSchema.safeParse({
        status: "done",
        summary: "fixed",
        url: "https://github.com/a/b/pull/1",
      }).success,
    ).toBe(true);
    expect(
      resultSchema.safeParse({
        status: "done",
        summary: "fixed",
        url: "not a url",
      }).success,
    ).toBe(false);
  });
});
