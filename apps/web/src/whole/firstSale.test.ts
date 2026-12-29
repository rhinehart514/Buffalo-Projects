import { afterEach, describe, expect, it, vi } from "vitest";

import { answersOf, givenBy, planOf, productOf } from "./firstSale";
import { empty, type Out, type Thing } from "./model/engine";

import { planFor } from "@/plan/planFor";
import { firstSaleRequestSchema } from "@/plan/request";
import { planRules } from "@/plan/rules";

const DAY = "2026-12-18";
const thing = (more: Partial<Thing>): Thing => ({
  id: "t1",
  said: "",
  name: "",
  icon: "Jar",
  track: "sell",
  have: [],
  made: DAY,
  ...more,
});
const out = (more: Partial<Out> = {}): Out => ({
  st: "sent",
  at: DAY,
  title: "A step",
  org: "An office",
  kind: "step",
  ...more,
});

afterEach(() => vi.unstubAllGlobals());

describe("what the rules call what they sell", () => {
  it.each([
    ["food", "hot sauce", "sauce"],
    ["food", "small batch kimchi", "sauce"],
    ["food", "sourdough bread", "home-food"],
    ["food", "baking cookies", "home-food"],
    ["food", "frozen pierogi", "other-food"],
    ["craft", "candles", "crafts"],
    ["art", "prints", "art"],
    ["grow", "tomatoes", "farm"],
    ["service", "lawn care", "service"],
    ["app", "an app", null],
    [undefined, "something", null],
  ])("%s, %s: %s", (kin, said, product) => {
    expect(productOf(thing({ kin, said }))).toBe(product);
  });
});

describe("what they've sent and heard, as the plan reads it", () => {
  it("takes this thing's steps and places only, under what came back", () => {
    const s = {
      ...empty(),
      out: {
        "t1/step:a": out(),
        "t1/place:b": out({ st: "yes", back: "2026-12-20" }),
        "t1/place:c": out({ st: "no" }),
        "t1/job:d": out(),
        "t1/step:e": out({ st: "given" }),
        "t10/step:f": out(),
      },
    };
    expect(
      answersOf(s, thing({})).map((x) => [x.key, x.said, x.answeredOn]),
    ).toEqual([
      ["step:a", null, null],
      ["place:b", "yes", "2026-12-20"],
      ["place:c", "no", DAY],
    ]);
  });

  it("settles the steps a part they have covers, unless they said otherwise", () => {
    const s = {
      ...empty(),
      out: { "t1/step:sales-tax-certificate": out({ st: "no" }) },
    };
    const answers = answersOf(s, thing({ have: ["tax", "food", "logo"] }));
    expect(
      answers.filter((x) => x.key === "step:sales-tax-certificate"),
    ).toEqual([expect.objectContaining({ said: "no" })]);
    expect(answers).toContainEqual(
      expect.objectContaining({
        key: "step:food-processing-license",
        said: "yes",
      }),
    );
    expect(
      firstSaleRequestSchema.safeParse({ product: "sauce", answers }).success,
    ).toBe(true);
  });

  it("knows the part a step gives once it comes through", () => {
    expect(givenBy("step:food-processing-license")).toBe("food");
    expect(givenBy("step:home-processor-registration")).toBe("food");
    expect(givenBy("step:sales-tax-certificate")).toBe("tax");
    expect(givenBy("place:a")).toBeNull();
  });
});

describe("the plan", () => {
  it("asks once for the same answers, and again after a failure", async () => {
    const plan = planFor({
      ...firstSaleRequestSchema.parse({ product: "sauce" }),
      today: DAY,
      rules: planRules(),
      sources: { events: [] },
    });
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("no", { status: 503 }))
      .mockResolvedValueOnce(Response.json({ plan: { days: "wrong" } }))
      .mockImplementation(async () => Response.json({ plan }));
    vi.stubGlobal("fetch", fetcher);
    const ask = { product: "sauce" as const };
    await expect(planOf(ask)).rejects.toThrow("didn’t load");
    await expect(planOf(ask)).rejects.toThrow();
    const [one, two] = await Promise.all([planOf(ask), planOf(ask)]);
    expect(one).toBe(two);
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
});
