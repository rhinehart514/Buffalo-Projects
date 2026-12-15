import type { RecordEvent, RecordSource, SourceKind } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { HEALTH_FORMULA } from "./health";
import { USAGE_NAME } from "./skeleton";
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
  /** Every day in the last `days` days except the ones listed. */
  const everyDay = (days: number, skip: (d: number) => boolean = () => false) =>
    Array.from({ length: days }, (_, d) => d).filter((d) => !skip(d));

  it("scores nothing before Building, and names the formula", () => {
    const { health } = readingsFrom([], [], NOW);
    expect(health.formula).toBe(HEALTH_FORMULA);
    expect(health.stage).toBe("idea");
    expect(health.score).toBeNull();
    expect(health.expected).toBe(0);
    expect(health.urgent).toEqual([]);
  });

  it("keeps 100 out of reach: steady daily work for twelve weeks still isn't full marks", () => {
    const repo = source("r", "repo");
    const { health } = readingsFrom([repo], commits("r", everyDay(84)), NOW);
    expect(health.stage).toBe("building");
    const shipping = health.parts.find((p) => p.id === "shipping")!;
    expect(shipping.checks.map((c) => c.state)).toEqual([
      "met",
      "met",
      "partly",
    ]);
    // Holding level earns half the slope: growing half again is the bar.
    expect(health.score).toBe(83);
    expect(health.score).toBeLessThan(100);
  });

  it("measures a project at Building on shipping alone, on a sliding scale", () => {
    const repo = source("r", "repo");
    const { health } = readingsFrom(
      [repo],
      commits("r", [0, 1, 2, 3, 8, 9, 15, 16, 22, 23, 30, 40]),
      NOW,
    );
    expect(health.expected).toBe(1);
    const [level, steady, slope] = health.parts[0]!.checks;
    expect(level!.fact).toBe("Progress on 10 of the last 28 days");
    expect(level!.earned).toBeCloseTo(10 / 24, 2);
    expect(steady!.fact).toBe("Progress in 6 of the last 12 weeks");
    expect(steady!.earned).toBe(0.5);
    expect(slope!.state).toBe("met");
    // Production is a later Stage's part: shown, not counted.
    expect(health.parts.find((p) => p.id === "production")!.expected).toBe(
      false,
    );
    expect(health.score).toBe(health.parts[0]!.score);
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

  it("scores an expected part with no source as 0: unproven is not healthy", () => {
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
    expect(health.expected).toBe(3);
    const usage = health.parts.find((p) => p.id === "usage")!;
    // A site alone counts no one.
    expect(usage.score).toBeNull();
    expect(health.scored).toBe(2);
    const shipping = health.parts.find((p) => p.id === "shipping")!.score!;
    const production = health.parts.find((p) => p.id === "production")!.score!;
    expect(health.score).toBe(Math.round((shipping + production + 0) / 3));
  });

  it("names at most three urgent things, quiet first, each with what it costs and no advice", () => {
    const repo = source("r", "repo");
    const site = source("s", "site");
    const { health } = readingsFrom(
      [repo, site],
      [
        ...commits("r", [20, 22, 25, 29, 33]),
        event("r", 21, "deploy", null, "source", "Production deploy"),
        event("s", 20, "check", {
          name: "site",
          result: "fail",
          simulated: false,
        }),
      ],
      NOW,
    );
    expect(health.urgent.length).toBeLessThanOrEqual(3);
    expect(health.urgent.map((u) => u.why)).toEqual([
      "quiet",
      "broken",
      "not-connected",
    ]);
    expect(health.urgent[0]!.fact).toBe("No progress read in 20 days");
    expect(health.urgent[1]!.fact).toBe("Its site failed its latest check");
    expect(health.urgent[2]!.fact).toBe(
      "Nothing counts people using it yet: no visitor counter or sales",
    );
    expect(health.urgent[2]!.fills).toContain("analytics");
    expect(health.urgent[2]!.points).toBe(33);
    for (const u of health.urgent) {
      expect(u.points).toBeGreaterThan(0);
      expect(u.fact).not.toMatch(/\b(should|try|consider|you need)\b/iu);
    }
  });

  it("lists everything holding the score back, the most points first, with what is already met", () => {
    const repo = source("r", "repo");
    const { health } = readingsFrom(
      [repo],
      [
        ...commits("r", everyDay(14)),
        event("r", 2, "deploy", null, "source", "Production deploy"),
      ],
      NOW,
    );
    expect(health.score).not.toBeNull();
    const points = health.gaps.map((g) => g.points);
    expect(points).toEqual([...points].sort((a, b) => b - a));
    // With the score, the gaps account for the whole hundred, give or take rounding.
    const held = points.reduce((t, p) => t + p, 0);
    expect(Math.abs(held + health.score! - 100)).toBeLessThanOrEqual(
      health.gaps.length,
    );
    // Every urgent thing is one of them.
    for (const u of health.urgent) {
      expect(health.gaps).toContainEqual(expect.objectContaining(u));
    }
    const site = health.gaps.find((g) => g.check === "production.answers");
    expect(site?.why).toBe("not-connected");
    expect(site?.fills).toEqual(["site"]);
    const checked = health.parts
      .filter((p) => p.expected)
      .flatMap((p) => p.checks);
    expect(health.done).toBe(checked.filter((c) => c.state === "met").length);
    for (const g of health.gaps) {
      expect(g.fact).not.toMatch(/\b(should|try|consider|you need)\b/iu);
    }
  });

  it("never counts a lost point twice: quiet holds all of Shipping's", () => {
    const repo = source("r", "repo");
    // Busy a month ago, quiet for 20 days: Shipping is also slowing.
    const { health } = readingsFrom(
      [repo],
      commits("r", [20, 22, 25, 29, 33, 35, 36, 38, 40, 42]),
      NOW,
    );
    expect(health.urgent.map((u) => u.why)).toEqual(["quiet"]);
    const listed = health.urgent.reduce((t, u) => t + u.points, 0);
    expect(listed).toBeLessThanOrEqual(100 - health.score! + 1);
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
    // Forty people is a start on a log scale, far from ten thousand.
    expect(usage.checks[0]!.earned).toBeGreaterThan(0.3);
    expect(usage.checks[0]!.earned).toBeLessThan(0.5);
    const revenue = own.parts.find((p) => p.id === "revenue")!;
    expect(revenue.expected).toBe(true);
    expect(revenue.checks[0]!.fact).toBe("$100 in the last 4 weeks");
    expect(revenue.checks[2]!.state).toBe("met");
    expect(own.funding).toEqual({ meets: 2, unknown: 1, open: 9 });
    expect(own.score).toBeLessThan(70);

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

  it("counts a video, an event hosted, a listing or a funded campaign toward Used, never as going live (12/15)", () => {
    const repo = source("r", "repo");
    for (const kind of ["channel", "events", "campaign", "store"] as const) {
      const outside = source("o", kind);
      const { health } = readingsFrom(
        [repo, outside],
        [
          ...commits("r", [1, 2]),
          ...[1, 3, 5, 8].map((d) => event("o", d, "release")),
        ],
        NOW,
      );
      expect(health.stage).toBe("used");
      const live = health.parts
        .find((p) => p.id === "production")!
        .checks.find((c) => c.id === "production.live")!;
      expect(live.fact).toBe("Nothing went live in the last 4 weeks");
    }
    // A package's versions are shipped: they are going live.
    const pkg = source("p", "package");
    const { health } = readingsFrom(
      [repo, pkg],
      [...commits("r", [1]), event("p", 2, "release")],
      NOW,
    );
    expect(health.stage).toBe("live");
    expect(
      health.parts
        .find((p) => p.id === "production")!
        .checks.find((c) => c.id === "production.live")!.fact,
    ).toBe("Went live on 1 day in the last 4 weeks");
  });

  it("counts a campaign as work done, like every other outside service", () => {
    const campaign = source("k", "campaign");
    const { health } = readingsFrom(
      [campaign],
      [event("k", 3, "release")],
      NOW,
    );
    expect(health.track).toBe("made");
    expect(
      health.parts
        .find((p) => p.id === "shipping")!
        .checks.every((c) => c.state !== "no-source"),
    ).toBe(true);
  });

  it("never costs a project for lacking a repo: a site, a counter and Stripe score as what they read", () => {
    const site = source("s", "site");
    const analytics = source("a", "analytics");
    const payments = source("pay", "payments");
    const { health } = readingsFrom(
      [site, analytics, payments],
      [
        event("s", 0, "check", {
          name: "site",
          result: "pass",
          simulated: false,
        }),
        ...[1, 3, 6, 9, 12, 16, 20, 26, 33, 41].map((d) =>
          event("pay", d, "order", { amount: 40, currency: "USD", live: true }),
        ),
        ...everyDay(28).map((d) =>
          event("a", d, "measure", { name: USAGE_NAME, value: 30, unit: "" }),
        ),
      ],
      NOW,
    );
    expect(health.track).toBe("made");
    expect(health.stage).toBe("paid");
    const shipping = health.parts.find((p) => p.id === "shipping")!;
    expect(shipping.score).not.toBeNull();
    expect(shipping.checks.every((c) => c.state !== "no-source")).toBe(true);
    for (const u of health.urgent) {
      expect(u.fills).not.toContain("repo");
      expect(u.fact).not.toMatch(/repo|commit|deploy|GitHub/iu);
    }
  });
});
