// @vitest-environment node

import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { hashKey, WaitsForYes } from "./asks";
import { defineCapability } from "./contract";
import { fitOf } from "./fit";
import { createKernel } from "./kernel";
import { means } from "./shape";
import { makeFromSteps } from "./steps";

const shops = defineCapability({
  name: "shops",
  title: "Shops",
  about: "Three shops.",
  by: "test",
  effect: "reads",
  input: z.strictObject({ most: z.number().default(3) }),
  output: z.object({
    shops: z.array(
      z.object({
        name: z.string(),
        towns: z.array(means("town", z.string())),
        open: z.boolean(),
      }),
    ),
  }),
  run: ({ most }) => ({
    shops: [
      { name: "A", towns: ["Buffalo"], open: true },
      { name: "B", towns: ["Elma"], open: false },
      { name: "C", towns: ["Buffalo"], open: true },
    ].slice(0, most),
  }),
});
const asked = vi.fn();
const sky = defineCapability({
  name: "sky",
  title: "Sky",
  about: "The sky over a town.",
  by: "test",
  effect: "reads",
  input: z.strictObject({
    town: means("town", z.string()).describe("Where"),
    day: means("day", z.iso.date()).optional(),
  }),
  output: z.object({ line: means("words", z.string()), snow: z.number() }),
  run({ town }) {
    asked(town);
    if (town === "Elma") {
      throw new Error("No forecast there.");
    }
    return { line: `Snow in ${town}`, snow: 9 };
  },
});
const OWNER = "the-owner's-key";
const shown: string[] = [];
const lamp = defineCapability({
  name: "lamp",
  title: "Lamp",
  about: "Says something on a lamp.",
  by: "test",
  effect: "acts",
  input: z.strictObject({ words: means("words", z.string().max(60)) }),
  output: z.object({ before: z.string().nullable() }),
  asks: ({ words }) => ({ words: `Say “${words}”?`, owner: hashKey(OWNER) }),
  run({ words }) {
    const before = shown.at(-1) ?? null;
    shown.push(words);
    return { before };
  },
  undo: (_, { before }) => void shown.push(before ?? ""),
});
const all = [shops, sky, lamp];
const kernel = () => createKernel({ capabilities: all });
const steps = (spec: object) => {
  const { get, list } = kernel();
  return makeFromSteps(
    { name: "made", title: "Made", about: "Made.", by: "a stranger", ...spec },
    get,
    list().map(({ name }) => name),
  );
};

describe("one capability after another", () => {
  it("finds what fits from what fields mean, not from a list of links", () => {
    expect(fitOf(shops, sky)).toMatchObject({
      by: [{ kind: "town", path: ["shops", "*", "towns", "*"], field: "town" }],
    });
    expect(fitOf(sky, lamp)).toMatchObject({ by: [{ kind: "words" }] });
    expect(fitOf(shops, lamp)).toBeNull();
  });

  it("puts one beside each part of another, asks once, and a failure stays put", async () => {
    asked.mockClear();
    const alone = await kernel().call(shops, {});
    const { output, added } = await kernel().call(shops, {}, { with: ["sky"] });
    expect(output).toEqual(alone.output);
    expect(added?.["sky"]).toEqual([
      { at: "shops.0", output: { line: "Snow in Buffalo", snow: 9 } },
      { at: "shops.1", missing: "No forecast there." },
      { at: "shops.2", output: { line: "Snow in Buffalo", snow: 9 } },
    ]);
    expect(asked.mock.calls).toEqual([["Buffalo"], ["Elma"]]);
  });

  it("never answers for a default when a part doesn't say", async () => {
    asked.mockClear();
    const unsure = defineCapability({
      ...shops,
      name: "unsure",
      output: z.object({
        shops: z.array(
          z.object({
            town: means("town", z.string()).nullable(),
            due: means("deadline", z.iso.date()),
          }),
        ),
      }),
      run: () => ({
        shops: [
          { town: "Buffalo", due: "2026-12-31" },
          { town: null, due: "2026-12-31" },
        ],
      }),
    });
    const { added } = await createKernel({
      capabilities: [unsure, sky],
    }).call(unsure, {}, { with: ["sky"] });
    expect(added?.["sky"]?.[1]).toEqual({
      at: "shops.1",
      missing: "It doesn't say its town.",
    });
    expect(asked.mock.calls).toEqual([["Buffalo"]]);
    // A last day to apply is not a day to look at the sky.
    expect(fitOf(unsure, sky)?.by).toHaveLength(1);
  });

  it("makes a new one from steps, which can be a step itself", async () => {
    const { capability, problems } = steps({
      input: { most: { is: "number", about: "How many", default: 3 } },
      steps: {
        shops: { use: "shops", with: { most: "$most" } },
        sky: {
          use: "sky",
          each: "$shops.shops",
          only: [{ of: "$item.open", is: true }],
          with: { town: "$item.towns.0" },
        },
      },
      answer: { pairs: "$sky" },
    });
    expect(problems).toEqual([]);
    const made = createKernel({ capabilities: [...all, capability!] });
    const { output, used } = await made.callByName("made", {});
    expect(output).toMatchObject({
      pairs: [
        { of: { name: "A" }, got: { snow: 9 } },
        { of: { name: "B" }, got: null },
        { of: { name: "C" }, got: { snow: 9 } },
      ],
    });
    expect(used.map(({ name }) => name)).toEqual([
      "shops",
      "sky",
      "sky",
      "made",
    ]);
    // It kept its meanings, so the next one along still fits.
    expect(fitOf(capability!, sky)).not.toBeNull();
  });

  it("says everything wrong at once, before anything runs", () => {
    const { problems, capability } = steps({
      steps: {
        a: { use: "shop" },
        b: { use: "sky", with: { town: "$today", city: "x" } },
        c: { use: "sky", each: "$today", with: { town: "$nowhere.x" } },
      },
      answer: { d: "$z" },
    });
    expect(capability).toBeNull();
    expect(problems).toHaveLength(6);
    expect(problems.join("\n")).toMatch(/no shop\. There is shops, sky, lamp/u);
    expect(problems.join("\n")).toMatch(/\$today is One day/u);
  });
});

describe("a person's yes", () => {
  it("holds everywhere, for exactly those words, once", async () => {
    shown.length = 0;
    const here = kernel();
    const waits = await here
      .call(lamp, { words: "Closed" })
      .catch((error: unknown) => error);
    expect(waits).toBeInstanceOf(WaitsForYes);
    // Asked again, it is the same question.
    await here.call(lamp, { words: "Closed" }).catch(() => undefined);
    expect(await here.waiting("someone else")).toEqual([]);
    const [ask, ...others] = await here.waiting(OWNER);
    expect(others).toEqual([]);
    expect(ask!.words).toBe("Say “Closed”?");
    expect(shown).toEqual([]);

    await expect(here.decide(ask!.id, "someone else", true)).rejects.toThrow();
    await Promise.allSettled([
      here.decide(ask!.id, OWNER, true),
      here.decide(ask!.id, OWNER, true),
    ]);
    expect(shown).toEqual(["Closed"]);
    await here.undo(ask!.id, OWNER);
    expect(shown.at(-1)).toBe("");
    await expect(here.undo(ask!.id, OWNER)).rejects.toThrow();
  });

  it("holds inside other capabilities, even with the owner's key", async () => {
    shown.length = 0;
    const { capability } = steps({
      steps: {
        sky: { use: "sky", with: { town: "Buffalo" } },
        lamp: { use: "lamp", with: { words: "Shut: {$sky.line}" } },
      },
      answer: { lamp: "$lamp" },
    });
    const here = createKernel({ capabilities: [...all, capability!] });
    const { output } = await here.callByName("made", {}, { key: OWNER });
    expect(output).toMatchObject({
      lamp: { waits: { words: "Say “Shut: Snow in Buffalo”?" } },
    });
    expect(shown).toEqual([]);
  });

  it("ends after an hour", async () => {
    let at = new Date("2026-12-26T12:00:00Z");
    const here = createKernel({ capabilities: all, now: () => at });
    await here.call(lamp, { words: "Late" }).catch(() => undefined);
    const [ask] = await here.waiting(OWNER);
    at = new Date("2026-12-26T13:00:01Z");
    expect(await here.waiting(OWNER)).toEqual([]);
    await expect(here.decide(ask!.id, OWNER, true)).rejects.toThrow();
  });
});

describe("what a capability remembers", () => {
  const counter = (name: string) =>
    defineCapability({
      name,
      title: name,
      about: name,
      by: "test",
      effect: "keeps",
      input: z.strictObject({}),
      output: z.object({ n: z.number() }),
      async run(_, { shelf }) {
        const kept = await shelf.change("n", z.number(), (n) => (n ?? 0) + 1);
        return { n: kept.value };
      },
      live: () => "n",
    });

  it("is its own, loses no change, and tells whoever watches", async () => {
    const here = createKernel({ capabilities: [counter("a"), counter("b")] });
    const changed = vi.fn();
    const stop = here.watch("a", {}, changed);
    await Promise.all(
      Array.from({ length: 50 }, () => here.callByName("a", {})),
    );
    expect(changed).toHaveBeenCalledTimes(50);
    stop?.();
    expect((await here.callByName("a", {})).output).toEqual({ n: 51 });
    expect((await here.callByName("b", {})).output).toEqual({ n: 1 });
    expect(changed).toHaveBeenCalledTimes(50);
  });
});
