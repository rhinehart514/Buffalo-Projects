import { describe, expect, it } from "vitest";

import { buildWorkLog, describeActor } from "../workLog";
import type { Milestone, WorkEntry } from "@/types/domain";

function workEntry(over: Partial<WorkEntry>): WorkEntry {
  return {
    id: "w1",
    builderId: "b1",
    source: "manual",
    title: "Manual entry",
    visibility: "public",
    dateKey: "2026-01-01",
    occurredAt: new Date("2026-01-01"),
    createdAt: new Date("2026-01-01"),
    ...over,
  };
}

function milestone(over: Partial<Milestone>): Milestone {
  return {
    id: "m1",
    builderId: "b1",
    shipped: "Shipped a thing",
    learned: "",
    next: "",
    comments: [],
    createdAt: new Date("2026-01-01"),
    ...over,
  };
}

describe("describeActor", () => {
  it("attributes GitHub, manual, agent, and cli sources", () => {
    expect(describeActor("github_commit").kind).toBe("github");
    expect(describeActor("github_release").kind).toBe("github");
    expect(describeActor("manual").kind).toBe("you");
    expect(describeActor("agent-draft").kind).toBe("agent");
    expect(describeActor("mcp").kind).toBe("agent");
    expect(describeActor("cli").kind).toBe("cli");
  });

  it("treats agentDrafted milestones as agent-authored regardless of source", () => {
    expect(describeActor("manual", true).kind).toBe("agent");
  });

  it("defaults unknown sources to the builder", () => {
    expect(describeActor(undefined).kind).toBe("you");
    expect(describeActor("something-new").kind).toBe("you");
  });
});

describe("buildWorkLog", () => {
  it("unions work entries and milestones into one reverse-chronological stream", () => {
    const log = buildWorkLog(
      [workEntry({ id: "w-old", occurredAt: new Date("2026-01-01") })],
      [milestone({ id: "m-new", createdAt: new Date("2026-03-01") })],
    );
    expect(log).toHaveLength(2);
    expect(log[0]?.id).toBe("ms_m-new"); // newest first
    expect(log[1]?.id).toBe("we_w-old");
  });

  it("uses milestone.shipped as the title and publishedAt date when present", () => {
    const [entry] = buildWorkLog(
      [],
      [
        milestone({
          shipped: "Launched the beta",
          publishedAt: new Date("2026-05-01"),
          source: "agent-draft",
        }),
      ],
    );
    expect(entry?.title).toBe("Launched the beta");
    expect(entry?.actor.kind).toBe("agent");
    expect(entry?.date.toISOString()).toContain("2026-05-01");
  });
});
