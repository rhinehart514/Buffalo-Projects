import type { RecordEvent } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import type { PortfolioRowView } from "../contracts";

import { checkName } from "../contracts";

import {
  changeOf,
  closedThisWeek,
  conditionOf,
  trendSeries,
  weekChange,
} from "./signals";

const quietState: PortfolioRowView["state"] = {
  stage: "idea",
  publicStage: "idea",
  lastMovementAt: null,
  quiet: false,
  measures: [],
  failingChecks: [],
  open: { any: 0, person: 0, claimed: 0 },
  attention: [],
  activeAgents: [],
  checks: [],
  openBySeverity: {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
    unrated: 0,
  },
  next: null,
  activity: Array.from({ length: 14 }, () => 0),
  flow: {
    opened: Array.from({ length: 14 }, () => 0),
    closed: Array.from({ length: 14 }, () => 0),
  },
  assigned: [],
  sources: [],
};

function row(
  state: Partial<PortfolioRowView["state"]> = {},
  status: PortfolioRowView["project"]["status"] = "active",
): PortfolioRowView {
  return {
    project: {
      id: "p1",
      name: "Kiln",
      line: "",
      status,
      visibility: "private",
      revision: 1,
      memberIds: ["ana"],
      groups: [],
      agents: { level: "report", people: {} },
    },
    state: { ...quietState, ...state },
    trend: [],
  };
}

const attention = (
  why: "needs-person" | "failing" | "unclaimed" | "quiet",
) => ({
  why,
  title: why,
  loopId: null,
  since: "2026-12-01T00:00:00.000Z",
});

describe("conditionOf", () => {
  it("ranks a call before a failure before risk before stalling", () => {
    expect(
      conditionOf(
        row({ attention: [attention("quiet"), attention("needs-person")] }),
      ),
    ).toBe("decide");
    expect(
      conditionOf(
        row({ attention: [attention("unclaimed"), attention("failing")] }),
      ),
    ).toBe("failing");
    expect(conditionOf(row({ attention: [attention("unclaimed")] }))).toBe(
      "risk",
    );
    expect(conditionOf(row({ attention: [attention("quiet")] }))).toBe(
      "stalled",
    );
  });

  it("calls a project moving only when something happened this week", () => {
    const lastWeek = Array.from({ length: 14 }, (_, i) => (i === 3 ? 2 : 0));
    const thisWeek = Array.from({ length: 14 }, (_, i) => (i === 12 ? 1 : 0));
    expect(conditionOf(row({ activity: lastWeek }))).toBe("steady");
    expect(conditionOf(row({ activity: thisWeek }))).toBe("moving");
  });

  it("lets a paused or archived project say only that", () => {
    expect(
      conditionOf(row({ attention: [attention("needs-person")] }, "paused")),
    ).toBe("paused");
    expect(conditionOf(row({}, "archived"))).toBe("archived");
  });
});

function event(
  kind: RecordEvent["kind"],
  data: RecordEvent["data"],
  actor: RecordEvent["actor"] = {
    kind: "agent",
    keyId: "k1",
    holderId: "ana",
    label: "grid",
  },
): RecordEvent {
  return {
    id: `${kind}-${String(Math.random())}`,
    projectId: "p1",
    kind,
    title: kind,
    body: null,
    at: "2026-12-06T00:00:00.000Z",
    recordedAt: "2026-12-06T00:00:00.000Z",
    actor,
    holderId: "ana",
    sourceId: null,
    url: null,
    data,
    contentHash: "0".repeat(64),
    supersedeKey: null,
    loopId: null,
    expiresAt: null,
    published: false,
  };
}

describe("changeOf", () => {
  it("keeps what a person reads out of an agent's exhaust", () => {
    const change = changeOf([
      event("finding", { severity: "high" }),
      event("finding", { severity: "low" }),
      event("finding", null),
      event("check", { name: "smoke", result: "fail", simulated: false }),
      event("check", { name: "board", result: "fail", simulated: true }),
      event("decision", null, { kind: "person", id: "ben" }),
      event("note", null, { kind: "person", id: "ben" }),
      event("note", null),
    ]);
    expect(change).toEqual({
      total: 8,
      serious: 1,
      failed: 1,
      decided: 1,
      said: 1,
    });
  });
});

describe("check names", () => {
  it("reads acronyms and joined words the way people say them", () => {
    expect(checkName("smoke")).toBe("Smoke");
    expect(checkName("seo")).toBe("SEO");
    expect(checkName("seo-audit")).toBe("SEO audit");
    expect(checkName("security_headers")).toBe("Security headers");
  });
});

describe("trends", () => {
  const now = Date.parse("2026-12-10T12:00:00.000Z");
  const line = (day: string, open: number, closed: number) => ({
    day,
    stage: 1,
    open,
    serious: 0,
    opened: 0,
    closed,
    pass: 0,
    checks: 0,
    activity: 0,
  });
  const trend = [line("2026-12-02", 10, 1), line("2026-12-08", 6, 3)];

  it("leaves days before recording unknown and carries levels over quiet days", () => {
    expect(trendSeries(trend, "open", 10, now)).toEqual([
      null,
      10,
      10,
      10,
      10,
      10,
      10,
      6,
      6,
      6,
    ]);
    // Done-counts never carry: a quiet day did nothing.
    expect(trendSeries(trend, "closed", 3, now)).toEqual([3, 0, 0]);
  });

  it("compares with a week ago only when a week is recorded", () => {
    expect(weekChange(trend, "open", now)).toBe(-4);
    expect(weekChange([line("2026-12-09", 3, 0)], "open", now)).toBeNull();
    expect(closedThisWeek(trend, now)).toBe(3);
  });
});
