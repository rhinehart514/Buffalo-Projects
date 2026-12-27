import { expect, it } from "vitest";

import { OPENING_KINDS } from "./contracts";
import { openingsByKey } from "./registry";

import { listSellingPlaces } from "@/selling/catalog";

const TODAY = "2026-12-26";
const sources = { events: [], bids: [], programs: [], purchases: [] };

it("finds each key as it stands, and leaves out one not listed", () => {
  const [first] = listSellingPlaces(TODAY);
  const key = `place:${first!.id}`;
  const found = openingsByKey([key, "place:nowhere", "nonsense"], {
    today: TODAY,
    sources,
  });
  expect([...found.keys()]).toEqual([key]);
  expect(found.get(key)).toMatchObject({ kind: "place", title: first!.name });
});

it("can look up every kind", () => {
  const keys = OPENING_KINDS.map((kind) => `${kind}:nowhere`);
  expect(openingsByKey(keys, { today: TODAY, sources }).size).toBe(0);
});
