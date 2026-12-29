/** Follow-ups and whole sentences, each said several ways. */
import { describe, expect, it } from "vitest";

import { all, type Rec } from "./engine";
import { jobsIn, listIn, type Fil } from "./lists";
import { amount, makesOf } from "@/intent/said";
import { D, DAY, holding, typed } from "@/test/whole/buffalo";
import {
  acts,
  LICENSES,
  options,
  sentence,
  steer,
  told,
  understand,
  within,
  type Slot,
} from "./want";

const S = (said: string, from: Fil = {}, kind: Rec = "job", day = DAY) =>
  steer(said, kind, from, D, day)!;
const welder = typed("looking for a welding job");
const onList = (fil: Fil = {}, kind: Rec = "job") => ({
  things: [welder],
  place: { kind, fil },
});
const does = (said: string, at = onList()) => acts(said, at, D, DAY)[0];

describe("changing a job list", () => {
  it.each([
    "closer to Lockport",
    "only in Lockport",
    "what about Lockport?",
    "Lockport",
    "near lockport please",
    "switch to Lockport",
  ])("town: %s", (said) => {
    expect(S(said)).toMatchObject({ fil: { town: "Lockport" }, miss: "" });
  });

  it.each([
    "at least 25 an hour",
    "$25+",
    "over $25/hr",
    "make it 25 dollars",
    "twenty five an hour",
    "pays at least $25",
    "from 25",
  ])("floor: %s", (said) => {
    expect(S(said).fil).toMatchObject({ lo: 25, unit: "hour" });
  });

  it("knows a year from an hour, and a ceiling from a floor", () => {
    expect(S("60k a year").fil).toMatchObject({ lo: 60000, unit: "year" });
    expect(S("60 a year").fil).toMatchObject({ lo: 60000, unit: "year" });
    expect(S("60k").fil.unit).toBe("year");
    expect(S("under $30 an hour").fil).toEqual({ hi: 30, unit: "hour" });
    expect(S("under $20", { lo: 25, unit: "hour" }).fil.lo).toBeUndefined();
    expect(S("over $40", { hi: 25, unit: "hour" }).fil.hi).toBeUndefined();
    expect(S("60k", { hi: 25, unit: "hour" }).fil.hi).toBeUndefined();
    expect(amount(" $1.5 million ")?.n).toBe(1500000);
    expect(amount(" nothing here ")).toBeNull();
    expect(amount(" from 5 miles ")).toBeNull();
  });

  it.each([
    "no nights",
    "I can't work nights",
    "not nights",
    "nothing at night",
    "hate nights",
    "no overnights",
  ])("shift left out: %s", (said) => {
    const { fil } = S(said, { shift: "night" });
    expect(fil).toEqual({ no: ["night"] });
  });

  it("turns a shift on, and back on", () => {
    expect(S("nights", { no: ["night"] }).fil).toEqual({ shift: "night" });
    expect(S("part-time mornings").fil).toEqual({
      job: "part_time",
      shift: "day",
    });
    expect(S("full time").fil.job).toBe("full_time");
  });

  it.each([
    "any town",
    "forget the town",
    "drop the town",
    "the town doesn't matter",
    "anywhere",
    "whatever town",
  ])("let go of the town only: %s", (said) => {
    expect(S(said, { town: "Olean", lo: 20 }).fil).toEqual({ lo: 20 });
  });

  it.each([
    "no degree",
    "without a degree",
    "I don't have a degree",
    "no college",
    "don't need a degree",
  ])("no degree: %s", (said) => {
    expect(S(said).fil.nodeg).toBe(true);
  });

  it("lets go of anything else by name", () => {
    const from: Fil = { lo: 20, nodeg: true, shift: "day", job: "full_time" };
    expect(S("forget the pay", from).fil.lo).toBeUndefined();
    expect(S("degree doesn't matter", from).fil.nodeg).toBeUndefined();
    expect(S("any hours", from).fil).toEqual({ lo: 20, nodeg: true });
    expect(S("start over", from).fil).toEqual({});
  });

  it("takes new ones, and ones their answers cover", () => {
    expect(S("just posted").fil.fresh).toBe(true);
    expect(S("ones I can get").fil.mine).toBe(true);
  });

  it("says what it couldn't place", () => {
    expect(S("in Lockport with dental").miss).toBe("dental");
    expect(steer("the", "job", {}, D, DAY)).toBeNull();
  });
});

describe("changing the other lists", () => {
  it.each([
    ["this weekend", DAY, "2026-12-27", DAY],
    ["this weekend", "2026-12-27", "2026-12-27", "2026-12-27"],
    ["next weekend", "2027-01-02", "2027-01-03", DAY],
    ["next weekend", "2027-01-02", "2027-01-03", "2026-12-27"],
    ["today", DAY, DAY, DAY],
    ["tomorrow", "2026-12-27", "2026-12-27", DAY],
    ["on Tuesday", "2026-12-29", "2026-12-29", DAY],
    ["next week", "2026-12-28", "2027-01-03", DAY],
    ["this week", DAY, "2027-01-01", DAY],
    ["this month", DAY, "2026-12-31", DAY],
  ])("%s is %s to %s, asked on %s... %s", (said, from, to, day) => {
    expect(S(said, {}, "event", day).fil).toEqual({ from, to });
  });

  it("narrows events by what they are about, and lets the day go", () => {
    expect(S("free ones", {}, "event").fil.topic).toBe("Free");
    expect(S("live music", {}, "event").fil.topic).toBe("Music");
    expect(S("any day", { from: DAY, to: DAY }, "event").fil).toEqual({});
  });

  it("narrows money and places", () => {
    expect(S("a grant for 5 grand", {}, "program").fil).toEqual({
      kind: "grant",
      need: 5000,
    });
    expect(S("any amount", { need: 5 }, "program").fil).toEqual({});
    expect(S("shops taking candles in Lockport", {}, "place").fil).toEqual({
      town: "Lockport",
      makes: "crafts",
      kind: "shop",
      taking: true,
    });
    expect(S("vegetables", {}, "place").did).toEqual(["farm goods"]);
  });
});

describe("one sentence, all of it", () => {
  it("hot sauce, money and a kitchen", () => {
    const parts = understand(
      "I make hot sauce, need $5,000 and a kitchen in Lockport",
      D,
      DAY,
    );
    expect(parts).toEqual([
      { kind: "program", fil: { need: 5000 } },
      { kind: "place", fil: { kind: "kitchen", town: "Lockport" } },
    ]);
    expect(makesOf("I make hot sauce")).toBe("food");
    expect(makesOf("a tutoring app")).toBeUndefined();
  });

  it("a whole job search in one breath", () => {
    const [search] = understand(
      "Looking for a welding job in Batavia from $20 an hour, no nights",
      D,
      DAY,
    );
    expect(search).toEqual({
      kind: "job",
      fil: {
        q: "welding",
        town: "Batavia",
        unit: "hour",
        lo: 20,
        no: ["night"],
      },
    });
    expect(jobsIn(D, search!.fil, DAY)).toHaveLength(1);
  });

  it("a market to sell at, and an evening out", () => {
    expect(understand("sell candles at farmers markets", D, DAY)[0]).toEqual({
      kind: "place",
      fil: { makes: "crafts", kind: "market" },
    });
    expect(understand("concerts tomorrow", D, DAY)[0]?.kind).toBe("event");
  });
});

describe("facts said out loud", () => {
  it("answers several questions at once", () => {
    const facts = told("I've got 5 years of welding and a CDL, no degree");
    expect(facts.map((x) => [x.key, x.v])).toEqual([
      ["years", "5"],
      ["cdl", "yes"],
      ["degree", "no"],
    ]);
    expect(told("I have a year of welding")[0]).toMatchObject({
      v: "1",
      name: "1 year of this work",
    });
    expect(told("I have two years of this")[0]?.v).toBe("2");
  });

  it.each([
    "I have insurance",
    "we're insured",
    "I've got insurance",
    "my insurance is sorted",
    "yes we have insurance",
  ])("%s", (said) => {
    expect(told(said)[0]).toMatchObject({ key: "ins", v: "yes" });
  });

  it("hears a no, and doesn't mistake a wish for a fact", () => {
    expect(told("I don't have a car")[0]?.v).toBe("no");
    expect(told("looking for a job in a high school")).toEqual([]);
    expect(LICENSES).toContain("cdl");
  });
});

describe("what a sentence means right now", () => {
  it.each([
    "stuck on the pay parser",
    "I'm stuck on the pay parser",
    "blocked by the pay parser",
    "can't figure out the pay parser",
    "need help with the pay parser",
  ])("stuck: %s", (said) => {
    expect(does(said)).toEqual({ do: "stuck", what: "The pay parser" });
  });

  it.each([
    "finished the hood",
    "I just shipped the hood",
    "launched the site",
    "we sold 12 bottles",
    "just finished the hood",
  ])("done: %s", (said) => {
    expect(does(said, { things: [welder] })?.do).toBe("done");
  });

  it.each([
    "no nights, near Olean",
    "near Olean, no nights",
    "Olean but never nights",
    "only Olean and no nights please",
    "in Olean without nights",
  ])("changes the list: %s", (said) => {
    expect(does(said)).toMatchObject({
      do: "steer",
      r: { fil: { town: "Olean", no: ["night"] } },
    });
  });

  it("remembers a fact about them before it changes a list", () => {
    for (const said of ["I've got a CDL", "I have 5 years and no degree"]) {
      expect(does(said)?.do, said).toBe("tell");
    }
  });

  it("tells a follow-up, a new project, another list and a question apart", () => {
    expect(does("in Olean", onList({ q: "nurse" }))?.do).toBe("steer");
    expect(does("I make candles")?.do).toBe("mine");
    expect(does("grants for small business")?.do).toBe("see");
    expect(does("what's ready for me?")?.do).toBe("ready");
    expect(does("how do I get a food license?")?.do).toBe("ask");
    expect(does("x")).toBeUndefined();
  });

  it("uses a leftover word to search when it finds something", () => {
    expect(does("machinist over $30 an hour")).toMatchObject({
      do: "steer",
      n: 1,
      r: { fil: { q: "machinist", lo: 30 }, miss: "" },
    });
  });

  it.each([
    "nurse jobs in Olean",
    "welding from $20 an hour",
    "free events",
    "grants for $5,000",
  ])("is still a search on the first screen: %s", (said) => {
    expect(acts(said, { things: [] }, D, DAY)[0]?.do).toBe("see");
  });

  it("starts something when it can't tell", () => {
    expect(acts("Binbright", { things: [] }, D, DAY)[0]?.do).toBe("mine");
  });
});

describe("the sentence at the top", () => {
  const says = (kind: Rec, f: Fil, thing?: boolean) =>
    sentence(kind, f, thing)
      .map((x) => x.t)
      .join("");

  it("reads like a person said it", () => {
    expect(says("job", {})).toBe(
      "Any work in any town, any pay, any hours, degree or not",
    );
    expect(
      says(
        "job",
        {
          town: "Olean",
          lo: 20,
          hi: 30,
          job: "part_time",
          shift: "day",
          no: ["night"],
          nodeg: true,
          mine: true,
          fresh: true,
        },
        true,
      ),
    ).toBe(
      "Work in Olean, $20 to $30 an hour, part-time, days, no nights, no degree, fits my answers, new",
    );
    expect(says("job", { lo: 50000, unit: "year" })).toContain(
      "$50K or more a year",
    );
    expect(says("job", { hi: 30, job: "full_time" })).toContain(
      "up to $30 an hour, full-time",
    );
    expect(says("event", { from: DAY, to: "2026-12-27", topic: "Free" })).toBe(
      "Anything on Dec 26 to Dec 27, free",
    );
    expect(says("event", { from: DAY, to: DAY })).toContain("on Dec 26,");
    expect(says("place", { makes: "farm", kind: "market", taking: true })).toBe(
      "Markets that take farm goods in any town, taking makers now",
    );
    expect(says("program", { need: 5000, kind: "investment", q: "food" })).toBe(
      "$5,000 as an investment for food",
    );
    expect(says("program", { kind: "grant" })).toBe("Any amount as a grant");
  });

  const slots: [Rec, Slot[]][] = [
    ["job", ["town", "pay", "hours", "deg", "mine", "fresh", "q"]],
    ["event", ["day", "topic", "q"]],
    ["place", ["town", "makes", "place", "taking"]],
    ["program", ["need", "deal"]],
  ];
  it.each(slots)("every %s choice leaves as many as it says", (kind, list) => {
    for (const slot of list) {
      const choices = options(D, kind, {}, slot, DAY);
      expect(choices.length).toBeGreaterThan(0);
      for (const o of choices) {
        expect(listIn(D, kind, o.fil, DAY), `${slot} ${o.label}`) //
          .toHaveLength(o.n);
      }
    }
  });

  it("counts by the year, on a Sunday, and only what is kept", () => {
    expect(options(D, "job", { unit: "year" }, "pay", DAY).at(-1)?.label).toBe(
      "By the hour",
    );
    const sunday = options(D, "event", {}, "day", "2026-12-27");
    expect(sunday.find((o) => o.label === "This weekend")?.fil).toEqual({
      from: "2026-12-27",
      to: "2026-12-27",
    });
    expect(options(D, "job", {}, "deg", DAY, () => false)[0]?.n).toBe(0);
  });
});

describe("holding a project to its sentence", () => {
  const found = all(D, welder, DAY);
  const kept = (fil: Fil) =>
    within(
      D,
      welder,
      holding(welder, { want: { t1: [{ kind: "job", fil }] } }),
      DAY,
      found,
    );

  it("keeps everything until they ask for less", () => {
    expect(within(D, welder, holding(welder), DAY, found)).toBe(found);
    expect(kept({ q: "welding", unit: "hour" })).toBe(found);
  });

  it("leaves other kinds alone when they narrow the jobs", () => {
    const some = kept({ town: "Lockport" });
    expect(some.filter((f) => f.kind === "job").map((f) => f.title)).toEqual([
      "Welder Fabricator",
    ]);
    expect(some.some((f) => f.kind === "step")).toBe(true);
  });
});

describe("what was read can be seen and taken off", () => {
  it.each([
    ["job", { remote: true }, "remote", "from home"],
    ["job", { entry: true }, "entry", "no experience"],
    ["event", { topic: "Music", free: true }, "free", "free"],
  ] as const)("%s %o says so", (kind, fil, slot, words) => {
    expect(sentence(kind, fil)).toContainEqual({ slot, t: words, on: true });
    expect(options(D, kind, fil, slot, DAY)[0]?.fil).toEqual({
      [slot]: undefined,
    });
  });
});
