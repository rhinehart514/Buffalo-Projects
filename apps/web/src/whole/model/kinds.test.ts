/** Each kind of record as a card, plus the small shared pieces: dates, words, blanks and what somebody answered. */
import { describe, expect, it } from "vitest";

import type { Entry, Thing } from "../contract";

import { bits, blanks, filled } from "./blanks";
import {
  addDays,
  between,
  clip,
  clock,
  isoOf,
  photo,
  prepare,
  siteOf,
} from "./data";
import { KINDS, kindOf, resolve, todo } from "./kinds";
import { read } from "./read";
import { buffalo, D, DAY, job } from "@/test/whole/buffalo";
import { countJobs, effective, now_, youOf } from "./you";

const NOON = new Date(`${DAY}T12:00`);
const person = (said: string, log: Entry[] = []): Thing => {
  const t = read(D, said, NOON);
  return { ...t, log: [...t.log, ...log] };
};
const card = (id: string) => resolve(D, person("hello"), id)!;
const said = (q: string, a: string): Entry => ({
  at: DAY,
  do: "answer",
  q,
  a,
});

describe("cards", () => {
  it("says what a job pays, or that nobody posted it", () => {
    const [welder, , mig, closed] = D.ix.job.ids.map((id) => card(`job:${id}`));
    expect(welder).toMatchObject({
      why: "$32 an hour, no degree asked, posted Dec 20",
      when: { words: "Posted Dec 20", is: "any" },
    });
    expect(mig?.when).toEqual({
      date: "2027-01-08",
      words: "Closes Jan 8",
      is: "closes",
    });
    expect(closed?.why).toMatch(/^Pay not posted/);
  });

  it("gives every record a source page and a why under 90 letters", () => {
    for (const kind of KINDS) {
      expect(kind.ids(D)).toHaveLength(kind.size(D));
      for (const id of kind.ids(D)) {
        const c = kind.card(D, id)!;
        expect(c.source).toMatchObject({ by: "page" });
        expect(c.why.length, c.why).toBeLessThanOrEqual(90);
        expect(kind.text(D, id).length).toBeGreaterThan(3);
        expect(todo(c)).toContain(c.title.slice(0, 5));
        expect(
          kind.facts?.(D, id).every((f) => f.label || f.text || f.quote),
        ).not.toBe(false);
      }
      expect(kind.card(D, "gone")).toBeNull();
      expect(kind.facts?.(D, "gone") ?? []).toEqual([]);
      expect(kind.text(D, "gone")).toBe("");
    }
  });

  it("reads a closing day out of a place's own words", () => {
    expect(card("place:ellicott-market").when).toEqual({
      date: "2027-03-01",
      words: "Taking applications until March 1, 2027",
      is: "closes",
    });
    expect(card("place:maker-shelf").ready).toMatchObject({
      does: "send",
      to: "hello@example.org",
    });
    expect(card("place:grant-kitchen").ready).toMatchObject({
      does: "open",
      to: "716-555-0100",
    });
  });

  it("says when a program opens or closes, and the sure amount", () => {
    expect(card("program:luminate-ny-cohort-10")).toMatchObject({
      big: "$100K",
      when: { is: "closes" },
    });
    expect(card("program:founders-go-big").when?.is).toBe("opens");
    expect(card("program:buffalo-angels").big).toBeUndefined();
  });

  it("keeps a step's order, its dates and how long it takes", () => {
    expect(card("rule:cornell-scheduled-process")).toMatchObject({
      after: ["rule:ny-home-food-check"],
      when: { date: "2027-01-04", is: "opens" },
    });
    expect(card("rule:ibew-41-apply")).toMatchObject({
      when: { is: "closes" },
      also: [{ is: "opens" }],
    });
    expect(card("rule:suny-erie-spring-2027").when?.is).toBe("happens");
  });

  it("drops a step once its day has passed", () => {
    const t = person("steamfitter apprentice job");
    const fit = (day: string) => kindOf("rule")!.fit(D, t, day);
    expect(fit("2027-01-12")).toContain("ua22-steamfitter-apply");
    expect(fit("2027-01-13")).not.toContain("ua22-steamfitter-apply");
  });

  it("filters each list the way its name says", () => {
    const count = (kind: string, label: string) => {
      const k = kindOf(kind)!;
      const f = k.filters.find((x) => x.label === label)!;
      return k.ids(D).filter((id) => f.is(D, id, DAY)).length;
    };
    expect(count("job", "No degree")).toBe(3);
    expect(count("job", "Part time")).toBe(3);
    expect(count("job", "Nights")).toBe(3);
    expect(count("job", "$25+ an hour")).toBe(7);
    expect(count("job", "New this week")).toBe(D.jobs.length);
    expect(count("event", "Startups")).toBe(2);
    expect(count("program", "Loans")).toBe(3);
    expect(count("place", "Taking makers now")).toBe(3);
    expect(count("place", "Art")).toBe(1);
  });

  it("puts their own cards first", () => {
    const t = person("an app for tutors");
    expect(resolve(D, t, "own:show")?.title).toMatch(/tutors/);
    expect(kindOf("own")!.fit(D, t, DAY)).toEqual(["show", "one-page"]);
    expect(resolve(D, t, "nothing:here")).toBeNull();
  });

  it("puts the closest job first, and only calls the closest one theirs", () => {
    const kind = kindOf("job")!;
    const t = person("welding job");
    const [first] = kind.fit(D, t, DAY);
    expect(kind.first?.(D, t, first!)).toBe(true);
    const machinist = kind.ids(D).find((id) => id.startsWith("cnc"))!;
    expect(kind.first?.(D, t, machinist)).toBe(false);
  });
});

describe("what they answered", () => {
  it("changes what fits, one answer at a time", () => {
    const t = person("need a job", [
      said("town", "Olean"),
      said("min", "20"),
      said("years", "3"),
      said("degree", "yes"),
      said("night", "yes"),
      said("type", "part_time"),
      said("lic", "rn"),
      said("lic", "cna"),
      said("lic", "no:rn"),
      said("car", "no"),
      said("topic", "school"),
      said("topic", "no:school"),
      said("shoe size", "9"),
    ]);
    expect(youOf(t)).toMatchObject({
      town: "Olean",
      min: 20,
      years: 3,
      degree: true,
      night: true,
      type: "part_time",
      lic: ["cna"],
      topics: ["nocar"],
    });
    const cleared = [said("town", ""), said("min", "0"), said("years", "")];
    const again = youOf({ ...t, log: [...t.log, ...cleared] });
    expect([again.town, again.min, again.years]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("counts jobs that agree, and never one that closed", () => {
    const count = (text: string) => countJobs(D, person(text).you, DAY);
    expect(count("welding job")).toBe(4);
    expect(count("welding job over $30 an hour")).toBe(2);
    expect(count("welding job, no degree, 6 years experience")).toBe(5);
    expect(count("nursing assistant job")).toBeLessThan(
      count("I am a nursing assistant, need a job"),
    );
  });

  it("undoes the last thing, a card's last thing, or one by its time", () => {
    const at = (n: number) => `2026-12-26T0${n}:00:00Z`;
    const log: Entry[] = [
      { at: at(1), do: "keep", card: "job:a" },
      { at: at(2), do: "keep", card: "job:b" },
      { at: at(3), do: "saw", until: DAY },
    ];
    const left = (undo: Entry) =>
      effective([...log, undo]).map((e) => e.at.slice(12, 13));
    expect(left({ at: at(4), do: "undo" })).toEqual(["1", "3"]);
    expect(left({ at: at(4), do: "undo", card: "job:a" })).toEqual(["2", "3"]);
    expect(left({ at: at(4), do: "undo", of: at(1) })).toEqual(["2", "3"]);
  });

  it("folds answers into the thing, and hides a card they took back", () => {
    const t = person("coffee cart", [
      said("track", "make"),
      said("track", "nonsense"),
      said("said", "I have a CDL"),
      { at: "1", do: "add", card: "own:ask" },
      { at: "2", do: "undo", of: "1" },
    ]);
    const now = now_(t);
    expect(now.track).toBe("make");
    expect(now.said).toBe("coffee cart. I have a CDL");
    expect(now.own.map((c) => c.id)).toEqual(["own:price"]);
  });
});

describe("the small pieces", () => {
  it("counts days and says times", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(between("2026-12-26", "2027-01-11")).toBe(16);
    expect(isoOf(NOON)).toBe(DAY);
    expect(["", "00:15", "12:00", "17:05"].map(clock)).toEqual([
      "",
      "12:15 AM",
      "12 PM",
      "5:05 PM",
    ]);
  });

  it("cuts at a word, and survives a bad link", () => {
    expect(clip("one two three four", 12)).toBe("one two…");
    expect(clip("short", 12)).toBe("short");
    expect(siteOf("https://www.example.org/a")).toBe("example.org");
    expect(siteOf("nope")).toBe("");
  });

  it("only shows a town photo we have, with its credit", () => {
    expect(photo("Hamburg")).toMatchObject({ src: "/places/hamburg.jpg" });
    expect(photo("Buffalo")?.credit).toMatch(/CC BY/);
    expect(photo("Atlantis")).toBeUndefined();
    expect(photo("constructor")).toBeUndefined();
  });

  it("gives twins their own ids and drops a rule with no source", () => {
    const twin = job({ title: "Cook" });
    const d = buffalo({ jobs: [twin, twin] });
    expect(new Set(d.ix.job.ids).size).toBe(2);
    expect(prepare(D, [{ ...D.rules[0]!, quote: "" }]).rules).toEqual([]);
    expect(prepare(D).rules).toEqual([]);
  });

  it("finds the blanks and fills only what somebody gave", () => {
    const words = "Hi [name], I'm [your name]. [name]?";
    expect(blanks(words)).toEqual(["name", "your name"]);
    expect(bits("Hi [name]!")).toEqual([
      { text: "Hi " },
      { blank: "name" },
      { text: "!" },
    ]);
    expect(filled(words, { name: "Sam", "your name": " " })).toBe(
      "Hi Sam, I'm [your name]. Sam?",
    );
  });
});
