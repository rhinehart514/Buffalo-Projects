import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { openingsByKey } from "./registry";
import { readOpeningSources } from "./sources";

const NOW = new Date("2026-12-26T17:00:00Z");
const fetched = vi.fn<(url: string) => Promise<Response>>();

beforeEach(() => {
  fetched.mockReset();
  fetched.mockImplementation(() => Promise.reject(new Error("down")));
  vi.stubGlobal("fetch", (url: string | URL) => fetched(String(url)));
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("reads no outside page for a kind kept here", async () => {
  expect(await readOpeningSources(NOW, ["place", "step", "buyer"])).toEqual({
    events: [],
    bids: undefined,
    unanswered: [],
  });
  expect(fetched).not.toHaveBeenCalled();
});

it("says bids went unanswered when the counties don’t reply", async () => {
  const sources = await readOpeningSources(NOW, ["bid"]);
  expect(sources).toMatchObject({ bids: [], unanswered: ["bid"] });
  expect(
    openingsByKey(["bid:any"], { today: "2026-12-26", sources }).size,
  ).toBe(0);
});
