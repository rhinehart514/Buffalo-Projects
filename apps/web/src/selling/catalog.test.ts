import { describe, expect, it } from "vitest";

import catalogJson from "./catalog.json";
import { getSellingPlace, listSellingPlaces, placeAsOf } from "./catalog";
import { sellingCatalogSchema, type SellingAnswer } from "./contracts";
import { aboutLine, sourceLine, statusDate, statusLine } from "./display";
import {
  pageSource,
  testAnswer,
  testFact,
  testPlace,
  toldSource,
} from "./testPlaces";

const TODAY = "2026-12-25";

describe("what a place's page says", () => {
  it("is asked about when the page says nothing", () => {
    const place = placeAsOf(testPlace(), TODAY);
    expect(place).toMatchObject({ status: "doesnt-say", answer: null });
    expect(statusLine(place)).toMatch(/doesn't say/u);
  });

  it("counts through its deadline, then only as what it once said", () => {
    const place = testPlace({
      answers: [
        testAnswer({
          deadline: "2027-01-31",
          season: { label: "the 2027 season", until: "2027-01-31" },
        }),
      ],
    });
    const lastDay = placeAsOf(place, "2027-01-31");
    expect(lastDay.status).toBe("taking");
    expect(statusDate(lastDay)).toBe("by Jan 31");

    const after = placeAsOf(place, "2027-02-01");
    expect(after).toMatchObject({ status: "doesnt-say", answer: null });
    expect(after.earlier.map(aboutLine)).toEqual(["About the 2027 season"]);
  });

  it("never reads an old season's fact as today's", () => {
    const old = testFact({
      field: "cost",
      text: "$100 for the 2025 season.",
      season: { label: "the 2025 season", until: "2025-10-31" },
      source: pageSource("The 2025 season fee is $100."),
    });
    const place = placeAsOf(testPlace({ facts: [testFact(), old] }), TODAY);
    expect(place.facts.map((fact) => fact.field)).toEqual(["takes"]);
    expect(place.earlier).toEqual([old]);
  });

  it("stops saying it opens later on the day it opens", () => {
    const later = (deadline: string | null) =>
      testPlace({
        answers: [
          testAnswer({ status: "later", opensAt: "2027-03-01", deadline }),
        ],
      });
    const before = placeAsOf(later(null), "2027-02-28");
    expect(before.status).toBe("later");
    expect(statusDate(before)).toBe("opens Mar 1");
    expect(placeAsOf(later("2027-04-01"), "2027-03-01")).toMatchObject({
      status: "taking",
      answer: { opensAt: null, deadline: "2027-04-01" },
    });
    // No closing date stated: we no longer know.
    expect(placeAsOf(later(null), "2027-03-01").status).toBe("doesnt-say");
  });
});

describe("what a place told us", () => {
  const told = (on: string, over: Partial<SellingAnswer> = {}): SellingAnswer =>
    testAnswer({
      status: "not-now",
      text: "It's full for now.",
      source: toldSource("We're full until somebody drops out.", on),
      ...over,
    });

  it("beats its page, and the newest telling beats an older one", () => {
    const place = placeAsOf(
      testPlace({
        answers: [
          testAnswer(),
          told("2026-12-01"),
          told("2026-12-20", { status: "taking", text: "Two tables opened." }),
        ],
      }),
      TODAY,
    );
    expect(place).toMatchObject({
      status: "taking",
      answer: { text: "Two tables opened." },
    });
    expect(sourceLine(place.answer!.source)).toBe(
      "They told us on December 20, 2026",
    );
  });

  it("counts for 45 days, then its page speaks again", () => {
    const place = testPlace({ answers: [testAnswer(), told("2026-12-01")] });
    expect(placeAsOf(place, "2027-01-15").status).toBe("not-now");
    const after = placeAsOf(place, "2027-01-16");
    expect(after.status).toBe("taking");
    expect(after.earlier.map(aboutLine)).toEqual(["As of December 1, 2026"]);
  });

  it("stops sooner when the window it named closes", () => {
    const place = testPlace({
      answers: [
        told("2026-12-01", { status: "taking", deadline: "2026-12-10" }),
      ],
    });
    expect(placeAsOf(place, "2026-12-10").status).toBe("taking");
    expect(placeAsOf(place, "2026-12-11").status).toBe("doesnt-say");
  });

  it("doesn't count before the day it was said", () => {
    const place = testPlace({ answers: [told("2026-12-28")] });
    expect(placeAsOf(place, TODAY).status).toBe("doesnt-say");
  });
});

describe("the list", () => {
  it("puts taking first by deadline, then opens later, ask them and not now", () => {
    const named = (id: string, answers: SellingAnswer[]) =>
      testPlace({ id, name: id, answers });
    const places = [
      named("full", [testAnswer({ status: "not-now" })]),
      named("silent", []),
      named("opens", [testAnswer({ status: "later", opensAt: "2027-03-01" })]),
      named("anytime", [testAnswer()]),
      named("soon", [testAnswer({ deadline: "2027-01-05" })]),
    ];
    expect(listSellingPlaces(TODAY, places).map((place) => place.id)).toEqual([
      "soon",
      "anytime",
      "opens",
      "silent",
      "full",
    ]);
    expect(getSellingPlace("nowhere", TODAY, places)).toBeNull();
  });
});

describe("the committed list", () => {
  const catalog = sellingCatalogSchema.parse(catalogJson);

  it("holds nothing a place told us: nobody has been asked", () => {
    const told = catalog.filter((place) =>
      [...place.answers, ...place.facts].some(
        ({ source }) => source.kind === "told",
      ),
    );
    expect(told).toEqual([]);
  });

  it("gives every place someone can't read an answer for a way to ask", () => {
    const stuck = catalog.filter(
      (place) => place.contacts.length === 0 && !place.applyUrl,
    );
    expect(stuck.map((place) => place.id)).toEqual([]);
  });
});
