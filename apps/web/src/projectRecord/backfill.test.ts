import { describe, expect, it } from "vitest";

import { ledgerBalances, planBackfill, type LegacyInput } from "./backfill";

const input: LegacyInput = {
  projects: [
    {
      id: "a",
      storageOwnerId: "ana",
      title: "Rodent Radar",
      githubRepoUrl: "https://github.com/rhinehart514/RodentRadar",
      coOwnerIds: ["ben"],
    },
    {
      id: "b",
      storageOwnerId: "ana2",
      title: "rodentradar dup",
      githubRepoUrl: "rhinehart514/rodentradar",
    },
    { id: "c", storageOwnerId: "ana", title: "My Project" },
    {
      id: "d",
      storageOwnerId: "ana",
      title: "Product Engineer - Client Web Systems",
      collaboratorIds: ["ben", "guest"],
    },
    { id: "a", storageOwnerId: "other", title: "Same id elsewhere" },
  ],
  grids: [
    {
      ownerId: "ana",
      repos: [
        {
          fullName: "rhinehart514/RodentRadar",
          liveUrl: "https://rodentradar.com",
        },
        { fullName: "rhinehart514/loose", liveUrl: null },
      ],
      ties: { "rhinehart514/RodentRadar": "a" },
    },
  ],
  workEntries: [
    {
      id: "w1",
      ownerId: "ana",
      projectId: "a",
      source: "manual",
      title: "x",
      visibility: "public",
    },
    {
      id: "w2",
      ownerId: "ana",
      source: "github_commit",
      title: "y",
      repoName: "rhinehart514/rodentradar",
    },
    {
      id: "w3",
      ownerId: "ana",
      source: "agent",
      title: "z",
      visibility: "public",
    },
  ],
  checks: [
    {
      ownerId: "ana",
      repo: "rhinehart514/RodentRadar",
      analysis: "board",
      verdict: "Fund if",
      tone: "if",
      simulated: true,
    },
    {
      ownerId: "ana",
      repo: "36in36/entryping",
      analysis: "smoke",
      verdict: "OK",
      tone: "yes",
    },
  ],
  handoffs: [
    {
      id: "h1",
      ownerId: "ana",
      repo: "rhinehart514/RodentRadar",
      kind: "check",
      status: "queued",
    },
    {
      id: "h2",
      ownerId: "ana",
      repo: "rhinehart514/RodentRadar",
      kind: "check",
      status: "cancelled",
    },
  ],
};

describe("planBackfill", () => {
  const plan = planBackfill(input);

  it("accounts for every row exactly once", () => {
    expect(ledgerBalances(plan, input)).toBe(true);
    expect(plan.ledger.workEntries).toEqual({
      mapped: 2,
      unattached: 1,
      skipped: 0,
      "needs-person": 0,
    });
    expect(plan.ledger.gridRepos).toEqual({
      mapped: 1,
      unattached: 1,
      skipped: 0,
      "needs-person": 0,
    });
    expect(plan.ledger.handoffs).toEqual({
      mapped: 1,
      unattached: 0,
      skipped: 1,
      "needs-person": 0,
    });
  });

  it("makes co-owners equal owners, collaborators viewers, and keeps ids unless two accounts share one", () => {
    const rodent = plan.projects.find(
      (p) => p.legacyId === "a" && p.name === "Rodent Radar",
    )!;
    expect(rodent.id).not.toBe("a");
    expect(rodent.owners).toEqual(["ana", "ben"]);
    expect(rodent.sources.map((s) => s.key)).toEqual([
      "repo:github.com/rhinehart514/rodentradar",
      "site:rodentradar.com",
    ]);
    expect(plan.projects.find((p) => p.legacyId === "d")!.viewers).toEqual([
      "ben",
      "guest",
    ]);
    expect(plan.projects.find((p) => p.legacyId === "c")!.id).toBe("c");
  });

  it("asks a person about placeholders, roles saved as projects and one repo on two projects", () => {
    expect(plan.projects.find((p) => p.legacyId === "c")!.flags).toEqual([
      "placeholder-name",
    ]);
    expect(plan.projects.find((p) => p.legacyId === "d")!.flags).toEqual([
      "looks-like-a-role",
    ]);
    expect(plan.sourceConflicts.map((c) => c.key)).toEqual([
      "repo:github.com/rhinehart514/rodentradar",
      "site:rodentradar.com",
    ]);
    expect(plan.sourceConflicts.every((c) => c.projects.includes("b"))).toBe(
      true,
    );
  });

  it("counts entries that were public so a person re-approves them instead of carrying the flag over", () => {
    expect(plan.previouslyPublicEntries).toBe(2);
  });
});
