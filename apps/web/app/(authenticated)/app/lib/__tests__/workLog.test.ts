import { describe, expect, it } from "vitest";

import { buildWorkLog, describeActor, groupLogEntries } from "../workLog";
import type { LogEntry } from "../workLog";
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

  it("carries contribution status from work entries", () => {
    const [entry] = buildWorkLog(
      [
        workEntry({
          title: "Built importer on a teammate project",
          contributionStatus: "self_logged_external",
        }),
      ],
      [],
    );

    expect(entry?.contributionStatus).toBe("self_logged_external");
  });
});

// Regression: a published milestone's publishedAt is a Firestore Timestamp on
// disk. The hub fetches via /api/builder/milestones, which returns
// NextResponse.json — degrading the Timestamp to a plain { seconds } object
// (no Date, no ISO string). buildWorkLog must still sort and date it, not emit
// NaN and silently scramble the log order. See WORK-SPEC §2.1.
describe("buildWorkLog date coercion across a JSON boundary", () => {
  it("dates a milestone whose publishedAt arrived as a serialized Timestamp", () => {
    const serialized = {
      seconds: Math.floor(new Date("2026-05-20").getTime() / 1000),
      nanoseconds: 0,
    };
    const log = buildWorkLog(
      [workEntry({ id: "w-old", occurredAt: new Date("2026-01-01") })],
      [milestone({ id: "m-new", publishedAt: serialized as unknown as Date })],
    );
    expect(log[0]?.id).toBe("ms_m-new"); // newest, not scrambled by NaN
    expect(Number.isNaN(log[0]?.date.getTime() ?? NaN)).toBe(false);
    expect(log[0]?.date.toISOString()).toContain("2026-05-20");
  });

  it("handles the admin-SDK _seconds Timestamp shape", () => {
    const serialized = {
      _seconds: Math.floor(new Date("2026-04-10").getTime() / 1000),
      _nanoseconds: 0,
    };
    const [entry] = buildWorkLog(
      [],
      [milestone({ publishedAt: serialized as unknown as Date })],
    );
    expect(entry?.date.toISOString()).toContain("2026-04-10");
  });

  it("falls an unparseable date to the epoch instead of NaN", () => {
    const log = buildWorkLog(
      [workEntry({ id: "w-real", occurredAt: new Date("2026-03-01") })],
      [
        milestone({
          id: "m-bad",
          publishedAt: "not-a-date" as unknown as Date,
        }),
      ],
    );
    expect(log[0]?.id).toBe("we_w-real"); // real date wins; bad date sinks
    expect(Number.isNaN(log[0]?.date.getTime() ?? NaN)).toBe(false);
    expect(Number.isNaN(log[1]?.date.getTime() ?? NaN)).toBe(false);
    expect(log[1]?.date.getTime()).toBe(0);
  });
});

describe("groupLogEntries", () => {
  const now = new Date("2026-05-28T12:00:00Z");
  const entry = (id: string, date: string): LogEntry => ({
    id,
    title: id,
    date: new Date(date),
    actor: { kind: "you", label: "added by you" },
  });

  it("returns no groups for an empty log", () => {
    expect(groupLogEntries([], now)).toEqual([]);
  });

  it("buckets entries within the last 7 days under 'This week'", () => {
    const groups = groupLogEntries(
      [entry("a", "2026-05-27"), entry("b", "2026-05-22")],
      now,
    );
    expect(groups).toHaveLength(1);
    expect(groups[0]?.label).toBe("This week");
    expect(groups[0]?.entries.map((e) => e.id)).toEqual(["a", "b"]);
  });

  it("groups older entries by month and keeps newest-first order", () => {
    const groups = groupLogEntries(
      [
        entry("recent", "2026-05-27"), // this week
        entry("mid", "2026-05-10"), // older same month
        entry("old", "2026-04-03"), // prior month
      ],
      now,
    );
    expect(groups.map((g) => g.label)).toEqual([
      "This week",
      "May 2026",
      "April 2026",
    ]);
    expect(groups[1]?.entries[0]?.id).toBe("mid");
    expect(groups[2]?.entries[0]?.id).toBe("old");
  });

  it("treats an entry exactly 7 days old as no longer 'This week'", () => {
    const [group] = groupLogEntries(
      [entry("edge", "2026-05-21T12:00:00Z")],
      now,
    );
    expect(group?.label).toBe("May 2026");
  });
});
