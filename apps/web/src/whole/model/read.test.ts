/** Plain words in, what somebody is doing out. Every phrasing here is one a person typed or would. */
import { describe, expect, it } from "vitest";

import type { Thing } from "../contract";

import { template } from "./claude";
import { kindOf, resolve } from "./kinds";
import { read } from "./read";
import { D, DAY } from "@/test/whole/buffalo";
import { thingOf } from "./thing";
import { normalize } from "@/intent/words";

const NOON = new Date(`${DAY}T12:00`);
const R = (said: string) => read(D, said, NOON);
const ids = (t: Thing, kind: string) => kindOf(kind)!.fit(D, t, DAY);
const stageOf = (said: string) => R(said).log.find((e) => e.do === "stage");

describe("which way they are going", () => {
  it.each([
    "I make hot sauce at home and want to sell it",
    "i make hot sause and want to selll it",
    "my grandmas salsa recipe, could it be in stores",
    "I make pots and want to sell more",
    "i knit hats, where can i sell them",
    "I want to open a coffee cart",
    "cofee cart",
    "I mow lawns and want more customers, my own business",
    "I quit my job to sell my paintings",
    "not looking for a job, I want to sell candles",
    "Coffee cart. i work full time",
    "coffee cart on weekends, i work at an office during the week",
    "thinking about a coffee cart, still got my day job",
    "i work nights as a nurse and want to sell candles",
    "tired of my job, want to sell cakes",
    "I sell jewelry around my regular job",
    "I cook for a living and want to sell my sauce",
  ])("sells: %s", (said) => {
    expect(R(said).track).toBe("sell");
    expect(ids(R(said), "job")).toEqual([]);
  });

  it.each([
    "A camera that spots bad parts on a production line",
    "An app that matches kids with tutors",
    "tutoring app",
    "a website where neighbors lend tools",
    "solar e-ink sign for doors",
    "I'm building a sensor that finds mice",
  ])("makes: %s", (said) => {
    expect(R(said).track).toBe("make");
  });

  it.each([
    "looking for a welding job",
    "I need a welding job",
    "Laid off welder, need $30 an hour",
    "lade off welder need 30 an hour",
    "welder looking for work",
    "find me work as a welder",
    "I'm a welder",
    "I weld and I'm out of work",
    "welding work near Buffalo",
    "I want to weld for a living",
    "between jobs, I weld",
  ])("wants work, welding first: %s", (said) => {
    const t = R(said);
    expect(t.track).toBe("work");
    const jobs = ids(t, "job").map((id) => resolve(D, t, `job:${id}`)!.title);
    expect(jobs[0]).toMatch(/weld/i);
  });

  it.each([
    "tutor job",
    "CNA now, want to become an RN",
    "need a jbo, no degree",
    "looking for part time work nights in Hamburg",
    "$25",
    "60k",
    "warehouse or driving, no car",
    "lost my job as a machinist, maybe my own shop",
    "I work at Wegmans and need a better job",
    "looking for work, I also sell jewelry",
    "I want to get hired at a bakery",
    "honestly after twenty years they closed the line, I need a paycheck by spring",
  ])("wants work: %s", (said) => {
    expect(R(said).track).toBe("work");
  });

  it.each([
    "I have an idea but I do not know what it is yet",
    "idk something of my own someday",
    "hello",
    "I want to start a business",
  ])("not sure yet: %s", (said) => {
    expect(R(said).track).toBe("idea");
  });

  it("sees what they make inside a long story", () => {
    const t = R(
      "so um my kids are grown now and my husband says I should do something with all the soap I make in the basement, people keep asking",
    );
    expect(t.track).toBe("sell");
    expect(t.you.makes).toEqual(["soap"]);
  });
});

describe("what they said about themselves", () => {
  it.each([
    ["need a job, 60k", 28.84],
    ["need a job $25", 25],
    ["work for 25 an hour", 25],
    ["$22/hr", 22],
    ["at least 18 dollars an hour", 18],
    ["need a job", undefined],
    ["need a job, $2 an hour", undefined],
  ])("%s", (said, least) => {
    expect(R(said).you.min).toBe(least);
  });

  it("hears a no as a no", () => {
    expect(R("job, no degree").you.degree).toBe(false);
    expect(R("job but I don't have a degree").you.degree).toBe(false);
    expect(R("job, I have a nursing degree").you.degree).toBe(true);
    expect(R("job with no experience").you.years).toBe(0);
    expect(R("job, 6 years experience").you.years).toBe(6);
    expect(R("I want a job but no nights").you.night).toBeUndefined();
    expect(R("I want a night shift job").you.night).toBe(true);
    expect(R("need work, no drivers license").you.lic).toBeUndefined();
    expect(R("need work, I have a CDL").you.lic).toEqual([
      "cdl",
      "drivers_license",
    ]);
    expect(R("I want to become an RN, I work as a CNA").you.lic).toEqual([
      "cna",
    ]);
  });

  it("only takes a town they named, and the longer name wins", () => {
    expect(R("jobs in lockport").you.town).toBe("Lockport");
    expect(R("jobs in buffalo").you.town).toBeUndefined();
  });

  it("keeps somebody with no car in their own town", () => {
    const t = R("need a job in Lockport, no car");
    const towns = ids(t, "job").map((id) => resolve(D, t, `job:${id}`)?.town);
    expect(towns).toEqual(["Lockport"]);
  });

  it.each([
    ["I'm a potter, I already sell on Instagram", 2],
    ["I have 20 customers for my candles", 2],
    ["my soap has regulars, want more shops", 3],
    ["I'm building an app for tutors", 1],
    ["our app has 40 users", 3],
    ["paying customers for my software, need more", 4],
    ["my app just launched", 2],
    ["I had an interview for a welding job", 2],
    ["I applied for a welding job", 1],
    ["I want to sell my hot sauce", 0],
    ["how do I start selling candles", 0],
    ["An app that matches kids with tutors", 0],
  ])("%s starts at step %i", (said, at) => {
    expect(stageOf(said)).toEqual(
      at ? { at: NOON.toISOString(), do: "stage", to: at } : undefined,
    );
  });

  it("gives an app for somebody those people to ask", () => {
    expect(R("an app for tutors").own[0]?.title).toBe(
      "Ask three tutors how they do it now",
    );
    expect(R("I'm building an app for tutors").own[0]?.title).toBe(
      "Watch three tutors use it",
    );
    expect(R("an app for doors").own[0]?.title).toMatch(/one person/);
  });
});

describe("which doors open", () => {
  it.each([
    "I make pots and want to sell more",
    "CNA now, want to become an RN",
    "I make hot sauce at home",
    "coffee cart",
  ])("%s never reaches investors or founders", (said) => {
    const t = R(said);
    const kinds = ids(t, "program").map(
      (id) => D.funding.find((f) => f.id === id)?.kind,
    );
    expect(kinds).not.toContain("Investment");
    expect(ids(t, "event").join()).not.toMatch(/founder/);
  });

  it("never hands a coffee cart the sauce steps", () => {
    const t = R("I want to open a coffee cart");
    expect(ids(t, "rule")).toContain("erie-mobile-food-permit");
    expect(ids(t, "rule").join()).not.toMatch(/cornell|home|20c/);
  });

  it("gives hot sauce the sauce steps in order, and a kitchen", () => {
    const t = R("I make hot sauce");
    const steps = ids(t, "rule");
    expect(steps).toContain("ny-20c-license");
    expect(steps.indexOf("ny-home-food-check")).toBeLessThan(
      steps.indexOf("ny-20c-license"),
    );
    expect(ids(t, "place")).toContain("grant-kitchen");
    expect(ids(t, "place")).not.toContain("full-shop");
  });

  it("keeps optics money for optics", () => {
    const has = (said: string) =>
      ids(R(said), "program").includes("luminate-ny-cohort-10");
    expect(has("A camera that spots bad parts on a production line")).toBe(
      true,
    );
    expect(has("a laser lens startup")).toBe(true);
    for (const said of ["tutoring app", "solar e-ink sign", "I make pots"]) {
      expect(has(said), said).toBe(false);
    }
  });

  it("does not send trained people to school for their own trade", () => {
    expect(ids(R("laid off, I'm a welder"), "rule")).not.toContain(
      "northland-welding",
    );
    expect(ids(R("I work as a CNA, need a job"), "rule")).not.toContain(
      "chs-cna-training",
    );
    const t = R("I work as a CNA, need a job");
    expect(ids(t, "job").join()).not.toMatch(/midwife/);
  });

  it("keeps both doors for a job hunt with a shop in mind", () => {
    const t = R("lost my job as a machinist, maybe my own shop");
    expect(ids(t, "job").length).toBeGreaterThan(0);
    expect(ids(t, "program").length).toBeGreaterThan(0);
  });
});

describe("drafts with no AI", () => {
  it.each([
    "I wanna do something but idk what",
    "laid off welder, I need $30 an hour",
    "I make hot sauce in Lockport and want it in stores",
    "building an app for tutors with coding agents every night",
    "our app has 40 users",
    "I'm a potter, I already sell on Instagram",
  ])("%s: never pastes it back, never promises", (said) => {
    const t = R(said);
    const cards = [
      ...t.own,
      ...["job", "event", "program", "place", "rule"].flatMap((kind) =>
        ids(t, kind).map((id) => resolve(D, t, `${kind}:${id}`)!),
      ),
    ];
    expect(cards.length).toBeGreaterThan(1);
    for (const card of cards) {
      const { words } = template(D, t, card);
      expect(words.length).toBeGreaterThan(20);
      expect(words).not.toContain(said);
      expect(words).not.toMatch(/you qualify|eligible|undefined|idk|!/i);
    }
  });

  it("uses what they make and where", () => {
    const t = R("I make hot sauce in Lockport and want it in stores");
    expect(template(D, t, resolve(D, t, "place:lockport-market")!).words) //
      .toMatch(/I make hot sauce in Lockport\. I would like to sell at Locks/);
  });

  it("falls back to their own words for a kind it doesn't know", () => {
    const t = R("coffee cart");
    const words = template(D, t, {
      id: "trailer:1",
      kind: "trailer",
      title: "Borrow a trailer",
      why: "",
      source: { by: "you" },
    }).words;
    expect(words).toMatch(/^Borrow a trailer\n\nIn your words: "coffee cart"/);
  });

  it("names the thing, or leaves it blank", () => {
    expect(thingOf(R("I'm building an app for tutors, every night"))).toBe(
      "an app for tutors",
    );
    expect(thingOf(R("I make candles and soap"))).toBe("candles");
    expect(thingOf(R("our app has 40 users"))).toBe("an app");
    expect(thingOf(R("my platform for tutors needs testers"))).toBe(
      "a platform for tutors",
    );
    expect(thingOf(R("a website that has recipes"))).toBe(
      "a website that has recipes",
    );
    expect(thingOf(R("hello"))).toBe("");
  });
});

describe("tidying what they typed", () => {
  it("fixes common slips and leaves real words alone", () => {
    expect(normalize("I’m a weldr, need a jbo")).toBe(
      "i'm a welder, need a job",
    );
    expect(normalize("coffee  and SALES")).toBe("coffee and sales");
    expect(normalize("a constructor toString app")).toBe(
      "a constructor tostring app",
    );
  });
});
