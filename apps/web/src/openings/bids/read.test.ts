import { readFileSync } from "node:fs";

import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Goal } from "../contracts";
import { bid } from "../kinds/bid";

import { BID_PAGES } from "./parse";
import { readBidSources, readOpenBids } from "./read";

import { uncachedRead } from "@/publicRecords/timedRead";

const page = (name: string) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
const PAGES = new Map<string, string>([
  [BID_PAGES.erie, page("erie.html")],
  [BID_PAGES.ecwa, page("ecwa.html")],
  [BID_PAGES.sewer, page("sewer.xml")],
]);
const NOW = new Date("2026-12-26T17:00:00Z");

const fetchText = (down: readonly string[] = []) => ({
  read: uncachedRead,
  fetchText: async (url: string) => {
    if (down.includes(url)) {
      throw new Error("down");
    }
    return PAGES.get(url) ?? "";
  },
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("open public work", () => {
  it("lists what is still open, soonest first", async () => {
    const { bids, answered, asked } = await readBidSources(NOW, fetchText());
    expect([answered, asked]).toEqual([3, 3]);
    expect(bids.map(({ closesOn }) => closesOn)).toEqual([
      "2026-12-31",
      "2026-12-31",
      "2027-01-13",
      "2027-01-15",
      "2027-01-19",
      "2027-01-27",
    ]);
    expect(bids[0]?.facts[0]).toBe(
      "Erie County lists December 31, 2026 as the submission deadline. Read the full request first",
    );
    expect(new Set(bids.map(({ key }) => key)).size).toBe(bids.length);
  });

  it("keeps a key when the deadline moves", async () => {
    const moved = {
      ...fetchText(),
      fetchText: async (url: string) =>
        (PAGES.get(url) ?? "").replaceAll(
          "December 31, 2026",
          "January 8, 2027",
        ),
    };
    const keys = async (reads: typeof moved) =>
      (await readBidSources(NOW, reads)).bids.map(({ key }) => key).sort();
    expect(await keys(moved)).toEqual(await keys(fetchText()));
  });

  it("returns the others when one source fails", async () => {
    const { bids, answered } = await readBidSources(
      NOW,
      fetchText([BID_PAGES.erie]),
    );
    expect(answered).toBe(2);
    expect(bids.map(({ organization }) => organization)).toEqual([
      "Erie County Water Authority",
      "Erie County Water Authority",
    ]);
  });

  it("does not hold the others for a source that never answers", async () => {
    vi.useFakeTimers();
    const reads = fetchText();
    let answered: number | undefined;
    void readBidSources(NOW, {
      ...reads,
      fetchText: (url) =>
        url === BID_PAGES.ecwa
          ? new Promise<string>(() => undefined)
          : reads.fetchText(url),
    }).then((result) => {
      answered = result.answered;
    });
    await vi.advanceTimersByTimeAsync(6_000);
    vi.useRealTimers();
    expect(answered).toBe(2);
  });

  it("says when a source failed, so none is never taken for all", async () => {
    const down = fetchText(Object.values(BID_PAGES));
    expect(await readOpenBids(NOW, down)).toEqual({ bids: [], whole: false });
    const one = await readOpenBids(NOW, fetchText([BID_PAGES.erie]));
    expect(one.whole).toBe(false);
    const all = await readOpenBids(NOW, fetchText());
    expect(all.whole).toBe(true);
    expect(all.bids).toHaveLength(6);
  });
});

describe("the bid kind", () => {
  const goal = (words: readonly string[]): Goal => ({
    product: "service",
    goods: null,
    words: { bid: words },
  });
  const context = async () => ({
    today: "2026-12-26",
    sources: {
      events: [],
      bids: (await readBidSources(NOW, fetchText())).bids,
    },
    answers: {},
  });

  it("lists all, and fits by the words in a title", async () => {
    const read = await context();
    expect(bid.all(read)).toHaveLength(6);
    const fitting = bid.fitting({
      ...read,
      goal: goal(["", "storage tank", "kiosk"]),
    });
    expect(fitting.map(({ facts }) => facts.at(-1))).toEqual([
      "Matches “kiosk”",
      "Matches “storage tank”",
    ]);
    // The agency's own name is not what the request is for.
    expect(bid.fitting({ ...read, goal: goal(["water authority"]) })).toEqual(
      [],
    );
    expect(bid.fitting({ ...read, goal: goal([]) })).toEqual([]);
  });

  it("drops one that closed since it was read, and marks a new deadline", async () => {
    const read = await context();
    expect(bid.all({ ...read, today: "2027-01-01" })).toHaveLength(4);
    const [first] = bid.all(read);
    const later = bid.all({
      ...read,
      sources: {
        events: [],
        bids: read.sources.bids.map((each) => ({
          ...each,
          closesOn: "2027-02-01",
        })),
      },
    });
    expect(later.find(({ key }) => key === first?.key)?.mark).not.toBe(
      first?.mark,
    );
  });

  it("has nothing to say when nothing was read", () => {
    expect(bid.all({ today: "2026-12-26", sources: { events: [] } })).toEqual(
      [],
    );
  });
});
