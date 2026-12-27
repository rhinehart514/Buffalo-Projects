import { describe, expect, it } from "vitest";

import { type Goal, PRODUCTS, type Product } from "../contracts";
import type { GoalContext } from "../defineKind";
import { step } from "../kinds/step";
import { STEP_ORDER, STEP_RULES } from "./catalog";
import { stepRuleSchema, stepRulesSchema } from "./contracts";
import { quotedIn } from "./sourceCheck";

const context = (product: Product | null): GoalContext => ({
  today: "2026-12-26",
  sources: { events: [] },
  goal: { product, goods: null, words: {} } satisfies Goal,
  answers: {} as GoalContext["answers"],
});
const idsFor = (product: Product | null) =>
  step.fitting(context(product)).map(({ key }) => key);
const rule = (id: string) => STEP_RULES.find((each) => each.id === id)!;

describe("what a rule here asks for", () => {
  it("covers everything someone can sell", () => {
    for (const product of PRODUCTS) {
      expect(idsFor(product), product).toContain("step:sales-tax-certificate");
    }
  });

  it("gives a service only what its source covers", () => {
    expect(idsFor("service")).toEqual([
      "step:sales-tax-certificate",
      "step:business-name-erie",
      "step:business-name-niagara",
    ]);
  });

  it("says which way of making food each step is for", () => {
    const facts = (id: string) =>
      step.fitting(context("home-food")).find(({ key }) => key === id)?.facts;
    expect(facts("step:home-processor-registration")).toContain(
      "If you make it at home",
    );
    expect(facts("step:food-processing-license")).toContain(
      "If you make it in a licensed kitchen",
    );
    expect(facts("step:sales-tax-certificate")).not.toContain(
      "If you make it at home",
    );
  });

  it("lists nothing until they say what they sell", () => {
    expect(idsFor(null)).toEqual([]);
  });

  it("keeps sauce out of a home kitchen, for the plan and not as an opening", () => {
    const home = STEP_RULES.filter(
      ({ way, products }) => way === "home" && products.includes("sauce"),
    );
    expect(home.map(({ id, effect }) => [id, effect])).toEqual([
      ["sauce-not-at-home", "bars"],
    ]);
    expect(home[0]?.what.source.quote).toMatch(/Sauces, salsas/u);
    expect(step.all(context(null)).map(({ key }) => key)).not.toContain(
      "step:sauce-not-at-home",
    );
  });

  it("allows the time each office states", () => {
    expect(rule("sales-tax-certificate").wait).toMatchObject({
      days: 20,
      means: "before",
    });
    expect(rule("home-processor-registration").wait).toMatchObject({
      days: 112,
      means: "up-to",
    });
    expect(rule("sauce-recipe-review").wait?.days).toBe(42);
    expect(rule("food-processing-license").wait?.days).toBe(60);
    expect(rule("food-stand-permit-erie").wait).toMatchObject({
      days: 5,
      means: "before",
    });
  });

  // A kitchen for rent once spoke for the state here.
  it("quotes each step from the office it names", () => {
    const sites: ReadonlyArray<[RegExp, string]> = [
      [/^New York State /u, "ny.gov"],
      [/^Erie County /u, "erie.gov"],
      [/^Niagara County /u, "niagaracounty.gov"],
      [/^Cornell /u, "cornell.edu"],
    ];
    const isOn = (url: string, site: string) =>
      new URL(url).hostname.endsWith(`.${site}`) ||
      new URL(url).hostname === site;
    for (const each of STEP_RULES) {
      const own = sites.find(([name]) => name.test(each.organization))?.[1];
      expect(own, each.organization).toBeDefined();
      expect(isOn(each.what.source.url, own!), each.id).toBe(true);
      for (const { url } of quotedIn(each)) {
        expect(
          sites.some(([, site]) => isOn(url, site)),
          `${each.id}: ${url}`,
        ).toBe(true);
      }
    }
  });

  it("puts one step after another only in someone's own words", () => {
    const edges = STEP_RULES.flatMap(({ id, after }) =>
      after.map((before) => `${id} after ${before}`),
    );
    expect(
      STEP_ORDER.map(({ step: id, after }) => `${id} after ${after}`).sort(),
    ).toEqual(edges.sort());
  });
});

describe("the contract", () => {
  const good = rule("home-processor-registration");

  it("refuses words with no source, or a source with no words or day", () => {
    const { source, ...unsourced } = good.what;
    expect(stepRuleSchema.safeParse(good).success).toBe(true);
    for (const what of [
      unsourced,
      { ...good.what, source: { ...source, quote: "" } },
      { ...good.what, source: { ...source, url: "http://a.example" } },
      { ...good.what, source: { ...source, checkedAt: "yesterday" } },
    ]) {
      expect(stepRuleSchema.safeParse({ ...good, what }).success).toBe(false);
    }
    expect(
      stepRuleSchema.safeParse({ ...good, cost: { text: "Free." } }).success,
    ).toBe(false);
  });

  it("refuses a step after one that isn't listed", () => {
    expect(stepRulesSchema.safeParse([good]).success).toBe(false);
  });
});
