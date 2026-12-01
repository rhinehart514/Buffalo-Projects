import type { Handoff, StoredCheck } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import {
  addedSaid,
  addFailed,
  checkKeyOf,
  fallen,
  resultCell,
  resultColumns,
} from "./resultsModel";

const NOW = Date.parse("2026-11-12T12:00:00.000Z");
const day = (n: number) => new Date(NOW - n * 86_400_000).toISOString();

function search(
  value: number,
  runAt: string,
  history: number[] = [],
): StoredCheck {
  return {
    repo: "me/erie",
    analysis: "search",
    label: "Search",
    verdict: String(value),
    tone: "yes",
    measure: { value, unit: "", better: "higher", max: 100 },
    detail: "Booking page blocks crawlers",
    source: "14 pages read",
    simulated: false,
    runAt,
    runBy: "seo skill",
    history: history.map((v, i) => ({ value: v, runAt: day(20 - i) })),
  };
}

function handoff(over: Partial<Handoff>): Handoff {
  return {
    id: "h",
    repo: "me/erie",
    kind: "check",
    analysis: "search",
    title: "Run search",
    brief: "",
    status: "queued",
    createdAt: day(0),
    ...over,
  };
}

const cell = (checks: StoredCheck[], handoffs: Handoff[] = []) =>
  resultCell({ repo: "me/erie", key: "search", checks, handoffs, nowMs: NOW });

describe("results as columns", () => {
  it("makes one column per key with its label and latest poster", () => {
    const speed: StoredCheck = {
      ...search(1.8, day(1)),
      analysis: "speed",
      label: "Speed",
      runBy: "lighthouse",
    };
    expect(resultColumns([search(81, day(0)), speed])).toEqual([
      {
        key: "search",
        label: "Search",
        by: "seo skill",
        unchecked: true,
        connection: false,
      },
      {
        key: "speed",
        label: "Speed",
        by: "lighthouse",
        unchecked: true,
        connection: false,
      },
    ]);
  });

  it("marks a column an outside system posts, from the recorded poster", () => {
    const revenue: StoredCheck = {
      ...search(207, day(0)),
      analysis: "stripe-revenue",
      label: "Revenue",
      runBy: "Stripe",
      postedBy: { kind: "connection", id: "c1", name: "Stripe" },
    };
    expect(resultColumns([revenue, search(81, day(0))])).toMatchObject([
      {
        key: "stripe-revenue",
        by: "Stripe",
        unchecked: false,
        connection: true,
      },
      { key: "search", connection: false },
    ]);
    // What a poster types about itself can't make it one.
    expect(
      resultColumns([{ ...search(1, day(0)), runBy: "Stripe" }])[0],
    ).toMatchObject({ connection: false });
  });

  it("shows the number, its trend and a delta toned by which way is better", () => {
    const up = cell([search(81, day(0), [52, 62])]);
    expect(up).toMatchObject({
      state: "measured",
      value: "81",
      trend: [52, 62, 81],
    });
    expect(up.delta).toEqual({ text: "+19", up: true, tone: "good" });
    const slower: StoredCheck = {
      ...search(4.1, day(0), [2.2]),
      measure: { value: 4.1, unit: "s", better: "lower" },
    };
    expect(cell([slower])).toMatchObject({
      value: "4.1 s",
      // Up is the sign; worse is the colour: a slower page rose and is bad.
      delta: { text: "+1.9", up: true, tone: "bad" },
    });
    const fell = cell([search(60, day(0), [80])]);
    expect(fell.delta).toEqual({ text: "−20", up: false, tone: "bad" });
    const quicker: StoredCheck = {
      ...search(1.5, day(0), [2.2]),
      measure: { value: 1.5, unit: "s", better: "lower" },
    };
    expect(cell([quicker]).delta).toEqual({
      text: "−0.7",
      up: false,
      tone: "good",
    });
  });

  it("says when it has never run, is running, is being fixed, failed, or went stale", () => {
    // No figure stands in for one that isn't there: the cell says it in words.
    expect(cell([])).toMatchObject({
      state: "none",
      value: "",
      sub: "not run yet",
    });
    expect(
      cell([], [handoff({ status: "claimed", claimedBy: "claude-code" })]),
    ).toMatchObject({
      state: "running",
      value: "",
      sub: "running · claimed by claude-code",
    });
    expect(
      cell([search(64, day(1))], [handoff({ kind: "fix" })]),
    ).toMatchObject({
      state: "fixing",
      value: "64",
      sub: "fix queued",
    });
    expect(
      cell(
        [search(64, day(2))],
        [
          handoff({
            status: "failed",
            result: { summary: "Couldn't reach the site", finishedAt: day(0) },
          }),
        ],
      ),
    ).toMatchObject({
      state: "failed",
      tone: "bad",
      sub: "Couldn't reach the site",
    });
    expect(cell([search(72, day(31))])).toMatchObject({
      state: "stale",
      sub: "31 days ago · stale",
    });
  });

  it("shows a small scale with its top, and a large one without", () => {
    const basics: StoredCheck = {
      ...search(3, day(0)),
      measure: { value: 3, unit: "", better: "higher", max: 4 },
    };
    expect(cell([basics]).value).toBe("3/4");
    expect(cell([search(81, day(0))]).value).toBe("81");
  });

  it("shows a word verdict in its tone when nothing was measured", () => {
    const word: StoredCheck = {
      ...search(0, day(0)),
      measure: undefined,
      verdict: "pass",
      tone: "yes",
    };
    expect(cell([word])).toMatchObject({
      state: "word",
      value: "pass",
      tone: "good",
      trend: [],
    });
  });
});

describe("a result that falls becomes the move", () => {
  const columns = [
    {
      key: "search",
      label: "Search",
      by: "seo skill",
      unchecked: true,
      connection: false,
    },
  ];
  it("names the worst fall of a tenth or more, and ignores small or good moves", () => {
    const fell = cell([search(64, day(0), [76])]);
    expect(fallen([fell], columns)).toEqual({ label: "Search", delta: "−12" });
    const wobble = cell([search(79, day(0), [81])]);
    expect(fallen([wobble], columns)).toBeNull();
    const rose = cell([search(81, day(0), [62])]);
    expect(fallen([rose], columns)).toBeNull();
  });
});

describe("who ran a result", () => {
  const poster = { kind: "user" as const, id: "me", name: "Me" };

  it("shows the recorded poster and keeps a different typed name as what it says", () => {
    const cellOf = cell([
      { ...search(81, day(0)), runBy: "tasha's script", postedBy: poster },
    ]);
    expect(cellOf).toMatchObject({
      runBy: "Me",
      unchecked: false,
      says: "tasha's script",
    });
    expect(cellOf.sub).toBe("Me · today");
    expect(
      resultColumns([
        { ...search(81, day(0)), runBy: "tasha's script", postedBy: poster },
      ])[0]?.by,
    ).toBe("Me");
  });

  it("says nothing extra when the typed name matches the poster", () => {
    expect(
      cell([{ ...search(81, day(0)), runBy: "me", postedBy: poster }]).says,
    ).toBeNull();
  });

  it("marks an old record's typed name as unchecked", () => {
    const old = cell([search(81, day(0))]);
    expect(old).toMatchObject({
      runBy: "seo skill",
      unchecked: true,
      says: null,
    });
    expect(old.sub).toBe("seo skill · unchecked · today");
  });
});

describe("adding a column", () => {
  it("names the check the way the Grid does", () => {
    expect(checkKeyOf("  Up Time! ")).toBe("up-time");
    expect(checkKeyOf("uptime")).toBe("uptime");
    expect(checkKeyOf("--")).toBe("");
  });

  it("says what happens next", () => {
    expect(addedSaid("uptime")).toBe(
      "Your assistant will run uptime on every project; the column appears with its first result.",
    );
  });

  it("says why it failed in one line", () => {
    expect(addFailed("uptime", new Error("Too many requests."))).toBe(
      "Couldn’t ask your assistant to run uptime: Too many requests. Try again.",
    );
    const slow = new DOMException("signal timed out", "TimeoutError");
    expect(addFailed("uptime", slow)).toBe(
      "Couldn’t ask your assistant to run uptime: it took too long. Try again.",
    );
    expect(addFailed("uptime", "?")).toBe(
      "Couldn’t ask your assistant to run uptime. Try again.",
    );
  });
});
