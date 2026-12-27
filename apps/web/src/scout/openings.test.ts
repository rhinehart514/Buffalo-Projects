import { describe, expect, it } from "vitest";

import { scoutLookSchema, type ScoutLookInput } from "./contracts";
import { scoutNews } from "./news";
import { standingOpenings } from "./openings";

import type { PublishedEvent } from "@/events/schema";
import { listOpenFunding } from "@/funding/catalog";
import type { OpeningSources } from "@/openings/defineKind";
import type { Purchase } from "@/publicRecords/purchases";
import { listSellingPlaces } from "@/selling/catalog";
import { bundledEvents } from "@/test/publishedReads";

const brief = { version: 1, lines: [], boundaries: {} };
const TODAY = "2026-12-25";

const [listed] = bundledEvents();
const event = (
  id: string,
  name: string,
  date: string,
  seriesId = id,
): PublishedEvent => ({
  ...listed!,
  id,
  seriesId,
  name,
  description: "",
  eventFamily: "",
  occurrenceDates: [date],
  dateOrCadence: date,
});

const none: OpeningSources = {
  events: [],
  programs: [],
  places: [],
  purchases: [],
};
const purchase: Purchase = {
  buyer: "Test Water Authority",
  what: "Lobby mural painting",
  amountUsd: 4_200,
  type: "Other services",
  award: "no-bid",
  dataset: "abcd-1234",
  year: 2024,
};
const look = (input: Partial<ScoutLookInput>) =>
  scoutLookSchema.parse({ making: "Murals", kinds: ["money"], ...input });
const found = (
  input: Partial<ScoutLookInput>,
  sources: Partial<OpeningSources>,
) =>
  standingOpenings({ brief }, look(input), TODAY, {
    ...none,
    ...sources,
  });

describe("what fits a project", () => {
  it("lists funding that is open now, never as something they qualify for", () => {
    const programs = listOpenFunding(TODAY);
    const all = found({}, { programs });
    expect(all.length).toBeGreaterThan(0);
    expect(all.every(({ kind }) => kind === "money")).toBe(true);
    const upcoming = programs.filter(({ status }) => status === "upcoming");
    for (const { id } of upcoming) {
      expect(all.map(({ key }) => key)).not.toContain(`money:${id}`);
    }
    expect(JSON.stringify(all)).not.toMatch(/you (?:qualify|are eligible)/iu);
  });

  it("puts funding for one line of work after the rest until they say theirs", () => {
    const programs = listOpenFunding(TODAY).filter(
      ({ status }) => status !== "upcoming",
    );
    const narrow = new Set(
      programs
        .filter(({ rules }) => rules.some(({ kind }) => kind === "sector"))
        .map(({ id }) => `money:${id}`),
    );
    const order = found({}, { programs }).map(({ key }) => narrow.has(key));
    expect(order).toContain(true);
    expect(order.lastIndexOf(false)).toBeLessThan(order.indexOf(true));
  });

  it("lists every place that hasn't said no, and says when its page is silent", () => {
    const places = listSellingPlaces(TODAY);
    const food = found({ kinds: ["place"], goods: "food" }, { places });
    const any = found({ kinds: ["place"] }, { places });
    expect(any.length).toBe(
      places.filter(({ status }) => status !== "not-now").length,
    );
    expect(food.length).toBeLessThan(any.length);
    const says = (id: string) =>
      food.find(({ key }) => key === `place:${id}`)?.facts.join(" ");
    expect(says("lexington-co-op")).toContain("Takes food");
    // Taking sellers, with a price, and a page that never names what it takes.
    expect(says("clinton-bailey-farmers-and-flea-market")).toContain(
      "Its page doesn’t say what it takes, so ask",
    );
    expect(says("copper-shop-gallery")).toBeUndefined();
  });

  it("says a purchase is past, with who bought it and where that was read", () => {
    const [only, ...rest] = found(
      { kinds: ["buyer"], buyerWords: ["mural", "lobby mural"] },
      { purchases: [purchase] },
    );
    expect(rest).toEqual([]);
    expect(only).toMatchObject({
      organization: "Test Water Authority",
      closesOn: null,
    });
    expect(only?.facts.join(" ")).toMatch(/\$4,200 in fiscal 2024/u);
    expect(only?.facts).toContain("A past purchase, not an open request");
    expect(only?.sourceUrl).toMatch(/^https:/u);
  });
});

describe("what is new since an agent last asked", () => {
  const kinds = ["buyer"] as const;
  const wanted = look({ kinds: [...kinds], buyerWords: ["mural", "sign"] });
  const standing = (...purchases: Purchase[]) =>
    standingOpenings({ brief }, wanted, TODAY, {
      ...none,
      purchases,
    });
  const sign = { ...purchase, what: "Shop sign painting" };
  const step = (
    cursor: string | null,
    items: ReturnType<typeof standing>,
    asked = wanted,
  ) => scoutNews({ look: asked, standing: items, cursor, limit: 1 });

  it("starts from now, tells a new one once, and never again after it drops out", () => {
    const start = step(null, standing(purchase));
    expect(start).toMatchObject({ told: [], more: false, missed: false });
    const next = step(start.cursor, standing(purchase, sign));
    expect(next.told.map(({ title }) => title)).toEqual(["Shop sign painting"]);
    expect(step(next.cursor, standing(purchase, sign)).told).toEqual([]);
    const gone = step(next.cursor, []);
    expect(step(gone.cursor, standing(purchase, sign)).told).toEqual([]);
  });

  it("hands out more than one a page at a time", () => {
    const start = step(null, []);
    const first = step(start.cursor, standing(purchase, sign));
    expect(first).toMatchObject({ more: true });
    const second = step(first.cursor, standing(purchase, sign));
    expect(second.more).toBe(false);
    expect(
      new Set([...first.told, ...second.told].map(({ key }) => key)).size,
    ).toBe(2);
  });

  it("starts over, saying so, when the look changes or the cursor is not ours", () => {
    const start = step(null, standing(purchase));
    const wider = look({ kinds: ["buyer"], buyerWords: ["mural", "banner"] });
    expect(step(start.cursor, standing(purchase, sign), wider)).toMatchObject({
      told: [],
      missed: true,
    });
    expect(step("s1.made-up", standing(sign))).toMatchObject({
      told: [],
      missed: true,
    });
  });
});

describe("events", () => {
  it("lists one that two phrases find, or that repeats, once, at its next date", () => {
    const events = [
      event("a", "Winter craft fair", "2027-01-09", "fair"),
      event("b", "Winter craft fair", "2027-02-13", "fair"),
      event("c", "Budget hearing", "2027-01-10"),
    ];
    const matches = found(
      { kinds: ["event"], eventWords: ["craft fair", "winter craft"] },
      { events },
    );
    expect(matches.map(({ title, closesOn }) => [title, closesOn])).toEqual([
      ["Winter craft fair", "2027-01-09"],
    ]);
  });
});
