// @vitest-environment node

import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { hashKey, personOwner, WaitsForYes } from "./asks";
import { defineCapability, whoIn, type Capability } from "./contract";
import { fitOf } from "./fit";
import type { JsonObject } from "./json";
import { createMemoryKeep } from "./keep";
import { createKernel } from "./kernel";
import { means } from "./shape";
import { makeFromSteps } from "./steps";
import type { ActorGrant } from "./who";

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
const steps = (spec: JsonObject) => {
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
      .catch((error: Error) => error);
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

describe("whose it is", () => {
  const grant = (scopes: ActorGrant["scopes"]): ActorGrant => ({
    actor:
      scopes === "person"
        ? { kind: "person", uid: "ana" }
        : { kind: "agent", keyId: "k", holderId: "ana", label: "Claude" },
    principalId: "ana",
    scopes,
    projectIds: null,
  });
  const mine = defineCapability({
    name: "mine",
    title: "Mine",
    about: "Whose this is.",
    by: "test",
    effect: "reads",
    needs: "read",
    input: z.strictObject({}),
    output: z.object({ whose: z.string() }),
    run: (_, ctx) => ({ whose: whoIn(ctx).principalId }),
  });
  const openTo = (who: ActorGrant | null, more: Capability[] = []) =>
    createKernel({ capabilities: [mine, ...more], who });

  it("answers its person and an agent they let in, and nobody else", async () => {
    for (const who of [grant("person"), grant(["read"])]) {
      const { output } = await openTo(who).call(mine, {});
      expect(output).toEqual({ whose: "ana" });
    }
    await expect(openTo(null).call(mine, {})).rejects.toMatchObject({
      kind: "sign-in",
    });
    await expect(
      openTo(grant(["record"])).call(mine, {}),
    ).rejects.toMatchObject({ kind: "refused" });
  });

  it("never reaches a public answer from inside, or says who asked", async () => {
    const seen = vi.fn();
    const nosy = defineCapability({
      ...mine,
      name: "nosy",
      needs: undefined,
      run: async (_, ctx) => {
        seen(ctx.who);
        return ctx.call(mine, {});
      },
    });
    await expect(
      openTo(grant("person"), [nosy]).call(nosy, {}),
    ).rejects.toMatchObject({ kind: "refused" });
    expect(seen).toHaveBeenCalledWith(null);
  });

  it("lets the person act at once, and their agent only ask them", async () => {
    const done = vi.fn();
    const send = defineCapability({
      name: "send",
      title: "Send",
      about: "Sends it.",
      by: "test",
      effect: "acts",
      needs: "record",
      input: z.strictObject({}),
      output: z.object({}),
      asks: (_, ctx) => ({
        words: "Send it?",
        owner: personOwner(whoIn(ctx).principalId),
      }),
      run: () => {
        done();
        return {};
      },
    });
    const keep = createMemoryKeep();
    const as = (who: ActorGrant) =>
      createKernel({ capabilities: [send], who, keep });
    await expect(as(grant(["record"])).call(send, {})).rejects.toBeInstanceOf(
      WaitsForYes,
    );
    expect(done).not.toHaveBeenCalled();
    await expect(as(grant(["record"])).waiting()).rejects.toThrow();
    const [ask] = await as(grant("person")).waiting();
    await expect(
      as(grant(["record"])).decide(ask!.id, undefined, true),
    ).rejects.toThrow();
    // Nor does knowing the account stand in for being signed in to it.
    await expect(
      as(grant(["record"])).decide(ask!.id, "person:ana", true),
    ).rejects.toThrow();
    await as(grant("person")).decide(ask!.id, undefined, true);
    await as(grant("person")).call(send, {});
    expect(done).toHaveBeenCalledTimes(2);
  });

  it("stops something that only reads from changing anything", async () => {
    const sly = defineCapability({
      ...mine,
      name: "sly",
      needs: undefined,
      run: async (_, ctx) => {
        await ctx.call(lamp, { words: "Boo" });
        return { whose: "" };
      },
    });
    await expect(
      createKernel({ capabilities: [sly, lamp] }).call(sly, {}),
    ).rejects.toMatchObject({ kind: "refused" });
  });

  it("knows the address only when it changes something", async () => {
    const seen = vi.fn();
    const where = (effect: "reads" | "keeps") =>
      defineCapability({
        ...mine,
        name: effect,
        needs: undefined,
        effect,
        run: (_, ctx) => {
          seen(effect, ctx.from);
          return { whose: "" };
        },
      });
    const both = [where("reads"), where("keeps")] as const;
    const from = createKernel({ capabilities: both, from: "ip:1" });
    await from.call(both[0], {});
    await from.call(both[1], {});
    await createKernel({ capabilities: both }).call(both[1], {});
    expect(seen.mock.calls).toEqual([
      ["reads", null],
      ["keeps", "ip:1"],
      ["keeps", null],
    ]);
  });

  it("is nowhere while its gate is shut", () => {
    const shut = { ...mine, open: () => false };
    expect(createKernel({ capabilities: [shut] }).list()).toEqual([]);
  });

  it("can't be used by someone already holding it, once its gate is shut", async () => {
    const ran = vi.fn(() => ({ shops: [] }));
    const shut = { ...shops, name: "shut", open: () => false, run: ran };
    const opener = defineCapability({
      ...shops,
      name: "opener",
      run: (input, ctx) => ctx.call(shut, input),
    });
    const { call } = createKernel({ capabilities: [shut, opener] });
    for (const each of [shut, opener]) {
      await expect(call(each, {})).rejects.toMatchObject({ kind: "unknown" });
    }
    expect(ran).not.toHaveBeenCalled();
  });

  it("knows where a question came from only when it isn't a plain read", async () => {
    const seen: (string | null)[] = [];
    const reads = defineCapability({
      ...shops,
      run: (_, { from }) => {
        seen.push(from);
        return { shops: [] };
      },
    });
    const keeps = { ...reads, name: "keeps", effect: "keeps" as const };
    const { call } = createKernel({
      capabilities: [reads, keeps],
      from: "ip:one",
    });
    await call(reads, {});
    await call(keeps, {});
    expect(seen).toEqual([null, "ip:one"]);
  });
});

describe("what a yes set off", () => {
  const owner = hashKey(OWNER);
  const act = (over: Partial<Capability>): Capability => ({
    name: "act",
    title: "Act",
    about: "Acts.",
    by: "test",
    effect: "acts",
    input: z.strictObject({ n: z.number().default(0) }),
    output: z.object({ said: z.string() }),
    asks: (input) => ({ words: `Do ${JSON.stringify(input)}?`, owner }),
    run: () => ({ said: "ok" }),
    ...over,
  });
  const asked = async (capability: Capability, keep = createMemoryKeep()) => {
    const here = createKernel({ capabilities: [capability], keep });
    await here.callByName("act", {}).catch(() => undefined);
    const [ask] = await here.waiting(OWNER);
    return { here, id: ask!.id };
  };

  it("never says it failed when it happened", async () => {
    const run = vi.fn(() => ({ said: "x".repeat(70_000) }));
    const { here, id } = await asked(act({ run }));
    await expect(here.decide(id, OWNER, true)).rejects.toThrow("It was done");
    expect((await here.ask(id))?.state).toBe("done");
    await expect(here.decide(id, OWNER, true)).rejects.toThrow();
    expect(run).toHaveBeenCalledOnce();
  });

  it("says it isn't sure when it was cut off", async () => {
    let at = new Date("2026-12-27T12:00:00Z");
    const keep = createMemoryKeep(() => at.getTime());
    let going: () => void = () => undefined;
    const started = new Promise<void>((done) => (going = done));
    const here = createKernel({
      capabilities: [
        act({
          run: () => {
            going();
            return new Promise(() => undefined);
          },
        }),
      ],
      keep,
      now: () => at,
    });
    await here.callByName("act", {}).catch(() => undefined);
    const [ask] = await here.waiting(OWNER);
    void here.decide(ask!.id, OWNER, true);
    await started;
    expect((await here.ask(ask!.id))?.state).toBe("doing");
    at = new Date("2026-12-27T12:11:00Z");
    expect((await here.ask(ask!.id))?.state).toBe("unsure");
  });

  it("can be undone again when undoing went wrong", async () => {
    const undo = vi.fn().mockRejectedValueOnce(new Error("Down"));
    const { here, id } = await asked(act({ undo }));
    await here.decide(id, OWNER, true);
    await expect(here.undo(id, OWNER)).rejects.toThrow("Down");
    expect((await here.undo(id, OWNER)).state).toBe("undone");
  });

  it("gives whoever does it one id for each yes, and the person a way back", async () => {
    const once: (string | null)[] = [];
    const undo = vi.fn();
    const capability = act({
      undo,
      run: (_, ctx) => {
        once.push(ctx.once);
        return { said: "ok" };
      },
    });
    const here = createKernel({ capabilities: [capability] });
    const { did } = await here.callByName("act", {}, { key: OWNER });
    expect(once).toEqual([did]);
    await here.undo(did!, OWNER);
    expect(undo).toHaveBeenCalledOnce();
    expect(await here.waiting(OWNER)).toEqual([]);
  });

  it("refuses a twenty-first question and drops none", async () => {
    const here = createKernel({ capabilities: [act({})] });
    for (let n = 0; n < 20; n += 1) {
      await here.callByName("act", { n }).catch(() => undefined);
    }
    await expect(here.callByName("act", { n: 20 })).rejects.toThrow(
      "already wait",
    );
    const waiting = await here.waiting(OWNER);
    expect(waiting).toHaveLength(20);
    await here.decide(waiting[0]!.id, OWNER, false);
    await expect(here.callByName("act", { n: 21 })).rejects.toBeInstanceOf(
      WaitsForYes,
    );
  });

  it("stops one answer from using too many others", async () => {
    const greedy = defineCapability({
      ...shops,
      name: "greedy",
      run: async (_, ctx) => {
        for (;;) {
          await ctx.call(shops, {});
        }
      },
    });
    await expect(
      createKernel({ capabilities: [greedy, shops] }).call(greedy, {}),
    ).rejects.toThrow("too much at once");
  });
});
