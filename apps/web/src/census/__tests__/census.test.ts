// @vitest-environment node
import { execFileSync } from "node:child_process";

import { describe, expect, it, vi } from "vitest";

import { firstPing, withWeek } from "../CensusPing";
import {
  CENSUS_WEEK_KEY,
  censusView,
  isGoogleSearch,
  isoWeekOf,
  referrerHost,
  weekReturn,
} from "../policy";
import { censusDaySchema, censusWeek, searchCoverage } from "../report";
import {
  censusFields,
  nestedFields,
  recordCensus,
  visitorOfDay,
  type CensusDependencies,
  type CensusFields,
} from "../store";

import type { RateLimitOutcome } from "@/services/http/rateLimit";

const outcome = (allowed: boolean): RateLimitOutcome => ({
  allowed,
  limit: 1,
  remaining: 0,
  resetEpochMs: 0,
  retryAfterSeconds: 0,
});

const ORIGIN = "https://buffaloprojects.com";

function deps(seen = new Set<string>()) {
  const writes: Array<{ date: string; fields: CensusFields }> = [];
  const weekWrites: Array<{ week: string; fields: CensusFields }> = [];
  const dependencies: CensusDependencies = {
    configured: () => true,
    address: () => "203.0.113.7",
    key: () => "test-key",
    today: () => "2026-12-16",
    check: vi.fn(async (cls: string, id: string) => {
      if (cls === "census.visitor-day") {
        const first = !seen.has(id);
        seen.add(id);
        return outcome(first);
      }
      return outcome(true);
    }),
    write: async (date, fields) => {
      writes.push({ date, fields });
    },
    writeWeek: async (week, fields) => {
      weekWrites.push({ week, fields });
    },
  };
  return { dependencies, writes, weekWrites };
}

const keys = (fields: CensusFields) => [...fields.keys()].sort();

describe("census", () => {
  it("keeps only the referring site's hostname, never its path or search", () => {
    expect(
      referrerHost("https://www.google.com/search?q=jane+doe+resume"),
    ).toBe("google.com");
    expect(referrerHost("https://buffaloprojects.com/jobs")).toBeNull();
    expect(referrerHost("android-app://com.slack")).toBeNull();
    expect(isGoogleSearch("google.co.uk")).toBe(true);
    expect(isGoogleSearch("mail.google.com")).toBe(false);
  });

  it("names a page by its section, so a builder's private page is never named", () => {
    expect(censusView({ p: "/b/jane/secret-launch" }).section).toBe("builders");
    expect(censusView({ p: "/jobs/acme-welder-1" }).section).toBe("jobs");
  });

  it("marks a visit's first page, with who sent it, and not pages reached from our own site", () => {
    expect(firstPing("/jobs", "https://www.google.com/", ORIGIN)).toEqual({
      p: "/jobs",
      l: 1,
      r: "https://www.google.com/",
    });
    expect(firstPing("/jobs", "", ORIGIN)).toEqual({ p: "/jobs", l: 1 });
    expect(firstPing("/jobs", `${ORIGIN}/events`, ORIGIN)).toEqual({
      p: "/jobs",
    });
  });

  it("counts a connection once a day as a visitor, and every page it reads", async () => {
    const { dependencies, writes } = deps();
    const request = new Request(`${ORIGIN}/api/census`);
    await recordCensus(
      { p: "/", l: 1, r: "https://www.google.com/" },
      request,
      dependencies,
    );
    await recordCensus({ p: "/jobs" }, request, dependencies);
    expect(writes.map((w) => w.fields.has("visitors"))).toEqual([true, false]);
    expect(writes.map((w) => w.fields.has("views"))).toEqual([true, true]);
    expect(keys(writes[0]!.fields)).toContain("googleLandings");
    expect(keys(writes[1]!.fields).join()).not.toContain("landings");
    expect(keys(writes[0]!.fields)).toContain("landings.google_com");
  });

  it("can't link a visitor across days: the day is inside the key", () => {
    const today = visitorOfDay("203.0.113.7", "2026-12-16", "k");
    expect(visitorOfDay("203.0.113.7", "2026-12-16", "k")).toBe(today);
    expect(visitorOfDay("203.0.113.7", "2026-12-17", "k")).not.toBe(today);
    expect(today).not.toContain("203.0.113.7");
  });

  it("counts automated browsers apart and never as people", async () => {
    const { dependencies, writes } = deps();
    await recordCensus(
      { p: "/", l: 1, b: 1 },
      new Request(ORIGIN),
      dependencies,
    );
    expect(keys(writes[0]!.fields)).toEqual(["bots", "date"]);
  });

  it("stops counting a connection past its daily budget", async () => {
    const { dependencies, writes } = deps();
    dependencies.check = vi.fn(async () => outcome(false));
    expect(
      await recordCensus({ p: "/" }, new Request(ORIGIN), dependencies),
    ).toBe("over-budget");
    expect(writes).toHaveLength(0);
  });

  it("adds a week and compares Google landings with Search Console's clicks", () => {
    const stored = [
      { date: "2026-12-09", visitors: 99 },
      {
        date: "2026-12-10",
        visitors: 10,
        views: 30,
        googleLandings: 6,
        landings: { google_com: 6 },
      },
      {
        date: "2026-12-16",
        visitors: 5,
        views: 9,
        googleLandings: 3,
        landings: { google_com: 3 },
      },
    ];
    const week = censusWeek(
      stored.map((day) => censusDaySchema.parse(day)),
      "2026-12-16",
    );
    expect(week).toMatchObject({
      start: "2026-12-10",
      days: 2,
      visitorDays: 15,
      views: 39,
      googleLandings: 9,
    });
    expect(week.landings).toEqual(new Map([["google_com", 9]]));
    expect(searchCoverage(9, 10)).toBe(0.9);
    expect(searchCoverage(9, null)).toBeNull();
  });

  it("writes nothing that identifies a person", () => {
    const fields = censusFields({
      date: "2026-12-16",
      section: "jobs",
      landing: true,
      referrer: "google.com",
      bot: false,
      newVisitor: true,
      campaign: null,
    });
    const stored = nestedFields(fields);
    expect(Object.keys(stored).sort()).toEqual([
      "date",
      "googleLandings",
      "landings",
      "sections",
      "updatedAt",
      "views",
      "visitors",
    ]);
    expect(Object.keys(stored["landings"] ?? {})).toEqual(["google_com"]);
    expect(Object.keys(stored["sections"] ?? {})).toEqual(["jobs"]);
  });
});

describe("census report command", () => {
  // The terminal has no `server-only` stand-in, as these tests do, so load it there.
  it("loads from a terminal", { timeout: 60_000 }, () => {
    const loaded = execFileSync(
      process.execPath,
      [
        "node_modules/tsx/dist/cli.mjs",
        "-e",
        'import("./src/census/report.ts").then((m) => console.log(typeof m.censusWeek))',
      ],
      { encoding: "utf8" },
    );
    expect(loaded.trim()).toBe("function");
  });
});

/** A Storage stand-in for the browser's localStorage. */
function memoryStorage(seed: [string, string][] = []): Storage {
  const values = new Map(seed);
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => {
      values.delete(key);
    },
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

describe("weekly returns", () => {
  it("names ISO weeks across a year end", () => {
    expect(isoWeekOf("2026-12-16")).toBe("2026-W51");
    expect(isoWeekOf("2026-12-28")).toBe("2026-W53");
    expect(isoWeekOf("2027-01-04")).toBe("2027-W01");
  });

  it("says whether a browser is new, back from last week, or back after a gap", () => {
    expect(weekReturn(null, "2026-12-16")).toBe("new");
    expect(weekReturn("2026-W50", "2026-12-16")).toBe("back");
    expect(weekReturn("2026-W47", "2026-12-16")).toBe("again");
    expect(weekReturn("2026-W51", "2026-12-16")).toBeNull();
    expect(weekReturn("2026-W53", "2027-01-04")).toBe("back");
    expect(weekReturn("garbage", "2026-12-16")).toBe("new");
  });

  it("sends the week once and remembers only the week, nothing that identifies", () => {
    const storage = memoryStorage([[CENSUS_WEEK_KEY, "2026-W50"]]);
    expect(withWeek({ p: "/jobs" }, storage, "2026-12-16")).toEqual({
      p: "/jobs",
      w: "back",
    });
    expect(withWeek({ p: "/events" }, storage, "2026-12-16")).toEqual({
      p: "/events",
    });
    expect(storage.length).toBe(1);
    expect(storage.getItem(CENSUS_WEEK_KEY)).toBe("2026-W51");
  });

  it("counts a weekly return in that week's document, not for bots", async () => {
    const { dependencies, weekWrites } = deps();
    await recordCensus(
      { p: "/", l: 1, w: "back" },
      new Request(ORIGIN),
      dependencies,
    );
    await recordCensus(
      { p: "/", l: 1, w: "new", b: 1 },
      new Request(ORIGIN),
      dependencies,
    );
    expect(weekWrites).toHaveLength(1);
    expect(weekWrites[0]!.week).toBe("2026-W51");
    expect(Object.keys(nestedFields(weekWrites[0]!.fields)).sort()).toEqual([
      "returns",
      "updatedAt",
      "visitors",
      "week",
    ]);
  });
});

describe("link labels", () => {
  it("keeps the short label our links carry and drops anything else", () => {
    expect(firstPing("/jobs", "", ORIGIN, "?via=mcp&q=jane")).toEqual({
      p: "/jobs",
      l: 1,
      c: "mcp",
    });
    expect(
      firstPing("/", "", ORIGIN, "?utm_source=alerts&utm_medium=email"),
    ).toMatchObject({ c: "alerts" });
    expect(firstPing("/", "", ORIGIN, "?via=jane@example.com")).toEqual({
      p: "/",
      l: 1,
    });
    expect(
      firstPing("/", "", ORIGIN, "?via=a%20long%20sentence%20someone%20typed"),
    ).toEqual({ p: "/", l: 1 });
  });

  it("counts a labelled visit once, on its first page only", async () => {
    const { dependencies, writes } = deps();
    await recordCensus(
      { p: "/", l: 1, c: "jobs.43north.org" },
      new Request(ORIGIN),
      dependencies,
    );
    await recordCensus(
      { p: "/jobs", c: "share" },
      new Request(ORIGIN),
      dependencies,
    );
    expect(keys(writes[0]!.fields)).toContain("campaigns.jobs_43north_org");
    expect(keys(writes[1]!.fields).join()).not.toContain("campaigns");
  });
});
