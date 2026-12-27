import { describe, expect, it } from "vitest";

import { type Goal, PRODUCTS, type Product } from "../contracts";
import type { GoalContext } from "../defineKind";
import { classes } from "../kinds/class";
import { CLASSES, classesOn } from "./catalog";
import { type ClassListing, classSchema } from "./contracts";

const TODAY = "2026-12-26";
const said = (quote: string, text = "What it says.") => ({
  text,
  source: { quote, url: "https://class.example/", checkedAt: "2026-12-20" },
});
const make = (over: Partial<ClassListing> = {}): ClassListing => ({
  id: "a-class",
  title: "A class",
  organization: "A school",
  kind: "class",
  products: ["crafts"],
  status: "open",
  starts: ["2027-01-11", "2027-02-08"],
  until: null,
  what: said("Learn to sell at a craft fair."),
  who: null,
  when: said("2027 dates: January 11, February 8"),
  cost: null,
  applyUrl: "https://class.example/",
  contacts: [],
  ...over,
});
const context = (
  product: Product | null,
  today: string = TODAY,
): GoalContext => ({
  today,
  sources: { events: [] },
  goal: { product, goods: null, words: {} } satisfies Goal,
  answers: {} as GoalContext["answers"],
});
const find = (id: string, today?: string) =>
  classes.all(context(null, today)).find(({ key }) => key === `class:${id}`);

describe("classes someone can still join", () => {
  it("moves to the next date, then drops off after the last", () => {
    const next = (day: string) =>
      classesOn(day, [make()]).map((item) => item.next);
    expect(next("2027-01-11")).toEqual(["2027-01-11"]);
    expect(next("2027-01-12")).toEqual(["2027-02-08"]);
    expect(next("2027-02-09")).toEqual([]);
  });

  it("keeps one with no dates until its words stop counting", () => {
    const later = make({
      status: "later",
      starts: [],
      when: said("Our next series begins in Spring 2027."),
      until: "2027-06-20",
    });
    expect(classesOn("2027-06-20", [later])).toHaveLength(1);
    expect(classesOn("2027-06-21", [later])).toEqual([]);
    const always = make({ starts: [], when: null });
    expect(classesOn("2030-01-01", [always])).toHaveLength(1);
  });

  it("closes on its next date, and is only new again with a new schedule", () => {
    const january = find("niagara-basic-food-safety")!;
    const february = find("niagara-basic-food-safety", "2027-01-12")!;
    expect([january.closesOn, february.closesOn]).toEqual([
      "2027-01-11",
      "2027-02-08",
    ]);
    expect(january.mark).toBe(february.mark);
  });
});

describe("who a class is for", () => {
  it("gives everyone one-to-one advice, whatever they sell", () => {
    const advice = CLASSES.filter(({ kind }) => kind === "counselling");
    expect(advice.length).toBeGreaterThan(0);
    for (const product of [...PRODUCTS, null]) {
      const keys = classes.fitting(context(product)).map(({ key }) => key);
      for (const { id } of advice) {
        expect(keys).toContain(`class:${id}`);
      }
    }
  });

  it("shows a class for one thing only to people who sell it", () => {
    const has = (product: Product) =>
      classes
        .fitting(context(product))
        .some(({ key }) => key === "class:niagara-basic-food-safety");
    expect(has("sauce")).toBe(true);
    expect(has("crafts")).toBe(false);
  });

  it("says when a page gives no price, instead of guessing", () => {
    expect(find("wedi-training-series")).toMatchObject({
      status: "later",
      facts: expect.arrayContaining(["Its page doesn’t say what it costs"]),
    });
  });
});

describe("the contract", () => {
  const fails = (over: Partial<ClassListing>) =>
    !classSchema.safeParse({ ...make(), ...over }).success;

  it("takes a date only where the page names the day and year", () => {
    expect(classSchema.safeParse(make()).success).toBe(true);
    expect(fails({ starts: ["2027-01-01"] })).toBe(true);
    expect(
      fails({ starts: ["2027-01-11"], when: said("January 11 at noon") }),
    ).toBe(true);
    expect(fails({ starts: ["2027-01-11"], when: null })).toBe(true);
    expect(fails({ starts: ["2027-02-08", "2027-01-11"] })).toBe(true);
  });

  it("refuses words about a year with no day they stop counting", () => {
    expect(fails({ starts: [] })).toBe(true);
    expect(fails({ starts: [], until: "2027-12-31" })).toBe(false);
  });

  it("refuses words with no source", () => {
    const unsourced = { text: "Free." };
    for (const part of ["what", "who", "when", "cost"]) {
      expect(
        classSchema.safeParse({ ...make(), [part]: unsourced }).success,
      ).toBe(false);
    }
  });

  it("refuses counselling kept for one kind of seller", () => {
    expect(fails({ kind: "counselling" })).toBe(true);
    expect(fails({ kind: "counselling", products: null })).toBe(false);
  });
});
