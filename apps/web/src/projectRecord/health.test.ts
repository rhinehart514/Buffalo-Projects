import type { RecordEvent, RecordSource, SourceKind } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { HEALTH_FORMULA } from "./health";
import { readingsFrom } from "./readings";

// 11:30pm in Buffalo on Sunday, December 14, 2026.
const NOW = new Date("2026-12-15T04:30:00Z");

function source(
  id: string,
  kind: SourceKind,
  countsPublicly = true,
): RecordSource {
  return {
    id,
    projectId: "p1",
    kind,
    key: `${kind}:${id}`,
    label: id,
    url: null,
    countsPublicly,
    attachedBy: { kind: "person", id: "ada" },
    attachedAt: "2026-06-01T00:00:00.000Z",
  };
}

let n = 0;
function event(
  sourceId: string,
  daysAgo: number,
  kind: RecordEvent["kind"],
  data: RecordEvent["data"] = null,
  by: "source" | "person" = "source",
  title = "Something",
): RecordEvent {
  n += 1;
  return {
    id: `e${n}`,
    projectId: "p1",
    kind,
    title,
    body: null,
    at: new Date(Date.UTC(2026, 11, 14 - daysAgo, 17)).toISOString(),
    recordedAt: NOW.toISOString(),
    actor:
      by === "source"
        ? { kind: "source", sourceId, adapter: "test" }
        : { kind: "person", id: "ada" },
    holderId: null,
    sourceId,
    url: null,
    data,
    contentHash: "0".repeat(64),
    supersedeKey: null,
    loopId: null,
    expiresAt: null,
    published: false,
  };
}

const commits = (sourceId: string, days: readonly number[]) =>
  days.map((d) => event(sourceId, d, "commit"));

describe("health", () => {
  it("scores nothing for a project with no source, and names the formula", () => {
    const { health } = readingsFrom([], [], NOW);
    expect(health.formula).toBe(HEALTH_FORMULA);
    expect(health.stage).toBe("idea");
    expect(health.score).toBeNull();
    expect(health.expected).toBe(0);
  });

  it("measures a project at Building on shipping alone, against its Stage", () => {
    const repo = source("r", "repo");
    const { health } = readingsFrom(
      [repo],
      commits("r", [0, 1, 2, 3, 8, 9, 15, 16, 22, 23, 30, 40]),
      NOW,
    );
    expect(health.stage).toBe("building");
    expect(health.track).toBe("software");
    expect(health.expected).toBe(1);
    const shipping = health.parts.find((p) => p.id === "shipping")!;
    expect(shipping.expected).toBe(true);
    expect(shipping.checks.map((c) => c.state)).toEqual(["met", "met", "met"]);
    expect(shipping.score).toBe(100);
    expect(health.score).toBe(100);
    // Production is a later Stage's part: shown, not counted.
    expect(health.parts.find((p) => p.id === "production")!.expected).toBe(
      false,
    );
  });

  it("draws its line from what had been read by the end of each week", () => {
    const repo = source("r", "repo");
    const { health } = readingsFrom(
      [repo],
      commits("r", [0, 1, 2, 3, 8, 9, 15, 16, 22, 23]),
      NOW,
    );
    expect(health.weeks).toHaveLength(12);
    // Before the first commit it was an idea: nothing to score.
    expect(health.weeks.slice(0, 8).every((w) => w === null)).toBe(true);
    expect(health.weeks.at(-1)).toBe(health.score);
    expect(health.weeks[8]).not.toBeNull();
  });

  it("gives partial credit and says what the evidence showed", () => {
    const repo = source("r", "repo");
    const { health } = readingsFrom(
      [repo],
      commits("r", [0, 1, 2, 3, 4, 30, 31, 32, 33, 34, 35, 36, 37, 38]),
      NOW,
    );
    const [level, steady, slope] = health.parts.find(
      (p) => p.id === "shipping",
    )!.checks;
    expect(level!.state).toBe("partly");
    expect(level!.fact).toBe("Progress on 5 of the last 28 days");
    expect(steady!.earned).toBe(0.25);
    expect(slope!.state).toBe("partly");
    expect(slope!.fact).toBe(
      "5 days in the last 4 weeks, 9 days the 4 weeks before",
    );
  });

  it("never counts what a person typed naming a source", () => {
    const repo = source("r", "repo");
    const { health } = readingsFrom(
      [repo],
      [
        event("r", 0, "commit", null, "person"),
        event("r", 1, "deploy", null, "person"),
      ],
      NOW,
    );
    expect(health.stage).toBe("idea");
    expect(health.parts.find((p) => p.id === "shipping")!.score).toBe(0);
  });

  it("scores Production and Usage once it is Live, and leaves a part with no source unscored", () => {
    const repo = source("r", "repo");
    const site = source("s", "site");
    const { health } = readingsFrom(
      [repo, site],
      [
        ...commits("r", [0, 1, 2, 3, 8, 9, 15, 16, 22, 23]),
        event("r", 2, "deploy", null, "source", "Production deploy"),
        event("r", 3, "deploy", null, "source", "Preview deploy"),
        event("s", 0, "check", {
          name: "site",
          result: "pass",
          simulated: false,
        }),
      ],
      NOW,
    );
    expect(health.stage).toBe("live");
    const production = health.parts.find((p) => p.id === "production")!;
    expect(production.checks.map((c) => c.state)).toEqual([
      "met",
      "partly",
      "met",
    ]);
    expect(production.score).toBe(83);
    const usage = health.parts.find((p) => p.id === "usage")!;
    // A site alone counts no one: Usage waits for a source that does.
    expect(usage.score).toBeNull();
    expect(usage.checks[0]!.state).toBe("no-source");
    expect(usage.checks[0]!.fills).toContain("analytics");
    expect(health.expected).toBe(3);
    expect(health.scored).toBe(2);
    expect(health.score).toBe(Math.round((100 + 83) / 2));
  });

  it("adds people reached per day, and reads payments as money, only for the project's own people", () => {
    const repo = source("r", "repo");
    const analytics = source("a", "analytics", false);
    const payments = source("p", "payments", false);
    const events = [
      ...commits("r", [0, 7, 14, 21, 1, 2, 3, 4, 5, 6]),
      ...[0, 7, 14, 21].map((d) =>
        event("a", d, "measure", {
          name: "people reached",
          value: 10,
          unit: "people",
        }),
      ),
      event("a", 35, "measure", {
        name: "people reached",
        value: 20,
        unit: "people",
      }),
      event("p", 3, "order", { amount: 40, currency: "USD", live: true }),
      event("p", 10, "order", { amount: 60, currency: "USD", live: true }),
      event("p", 12, "order", { amount: 500, currency: "USD", live: false }),
      event("p", 40, "order", { amount: 50, currency: "USD", live: true }),
    ];
    const own = readingsFrom([repo, analytics, payments], events, NOW, {
      privateSources: true,
      funding: { meets: 2, unknown: 1, open: 9 },
    }).health;
    expect(own.stage).toBe("paid");
    const usage = own.parts.find((p) => p.id === "usage")!;
    expect(usage.checks[0]!.fact).toBe("40 people reached in the last 4 weeks");
    expect(usage.checks[1]!.state).toBe("met");
    const revenue = own.parts.find((p) => p.id === "revenue")!;
    expect(revenue.expected).toBe(true);
    expect(revenue.checks[0]!.fact).toBe("$100 in the last 4 weeks");
    expect(revenue.checks.map((c) => c.state)).toEqual(["met", "met", "met"]);
    expect(own.funding).toEqual({ meets: 2, unknown: 1, open: 9 });

    // A shared view: private sources don't count, and nothing about money shows.
    const shared = readingsFrom(
      [repo, analytics, payments],
      events,
      NOW,
    ).health;
    expect(shared.stage).toBe("building");
    expect(
      shared.parts
        .find((p) => p.id === "revenue")!
        .checks.every((c) => c.state === "no-source"),
    ).toBe(true);
    expect(shared.funding).toBeNull();
  });

  it("uses the made formula for a project sold off a screen: no Production, Revenue from Used", () => {
    const store = source("st", "store");
    const { health } = readingsFrom(
      [store],
      [
        event("st", 1, "order", { amount: 25, currency: "USD", live: true }),
        event("st", 2, "measure", { name: "customers", value: 4, unit: "" }),
      ],
      NOW,
    );
    expect(health.track).toBe("made");
    expect(health.parts.map((p) => p.id)).toEqual([
      "shipping",
      "usage",
      "revenue",
    ]);
    expect(health.stage).toBe("paid");
    expect(health.parts.find((p) => p.id === "usage")!.checks[0]!.fact).toBe(
      "4 customers now",
    );
  });
});
