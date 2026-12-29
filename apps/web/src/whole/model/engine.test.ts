/** What fits, what opens it, and what goes first. */
import { describe, expect, it } from "vitest";

import { hiring } from "@/intent/read";

import {
  all,
  brief,
  chips,
  deckOf,
  groups,
  hour,
  ics,
  key,
  like,
  line,
  missing,
  nameOf,
  needNames,
  news,
  next,
  open,
  org,
  orgs,
  record,
  recOf,
  search,
  start,
  tags,
  today,
  yes,
  type Rec,
  type Thing,
} from "./engine";
import { buffalo, D, DAY, holding, job, typed } from "@/test/whole/buffalo";

const RECS = ["job", "event", "program", "place"] as const satisfies Rec[];
const jobAt = (title: string) => D.jobs.findIndex((j) => j[0] === title);
const shown = (t: Thing) => open(D, t, DAY).map((f) => f.title);

describe("from nothing typed to something open", () => {
  it.each([
    "Binbright, a bin light",
    "I'm in a band",
    "I make hot sauce",
    "a tutoring app",
    "looking for a welding job",
    "I'm a CNA who wants nights",
    "ceramic mugs",
    "I run a bakery in Hamburg and need a baker",
    "i want to be a truck driver",
  ])("%s", (said) => {
    const list = open(D, typed(said), DAY);
    expect(list.length).toBeGreaterThan(0);
    for (const f of list) {
      expect((f.due ?? f.when?.date ?? DAY) >= DAY, f.title).toBe(true);
      expect(f.src.url).toMatch(/^https?:/);
      expect(f.src.checked).toMatch(/^\d{4}-/);
    }
  });

  it("puts the welder's jobs first, without the closed one or the boss's", () => {
    const jobs = open(D, typed("looking for a welding job"), DAY)
      .filter((f) => f.kind === "job")
      .map((f) => f.title);
    expect(jobs[0]).toBe("Welder");
    expect(jobs).toContain("CNC Machinist");
    expect(jobs).not.toContain("Welding Supervisor");
    expect(jobs.filter((t) => t === "Welder")).toHaveLength(1);
  });

  it("reads a new trade as a job hunt, not a business", () => {
    const t = typed("i want to be a truck driver");
    expect(t.track).toBe("work");
    expect(shown(t)).not.toContain("CDL A Driver");
    expect(shown({ ...t, have: ["drivers_license"] })).toContain(
      "Truck Driver NON CDL",
    );
    expect(shown({ ...t, have: ["cdl"] })).toContain("CDL A Driver");
  });

  it("remembers what they said they already have", () => {
    expect(start(D, "I already sell hot sauce", DAY).have).toEqual(
      expect.arrayContaining(["food", "tax", "sales"]),
    );
    expect(start(D, "our app has 40 users, me and my partner", DAY).have) //
      .toEqual(["proto", "sales", "team"]);
    expect(start(D, "I own a candle shop", DAY).have).toContain("biz");
    expect(start(D, "I don't know yet", DAY).name).toBe("Not sure yet");
  });

  it("asks before it offers anything to somebody who doesn't know yet", () => {
    expect(open(D, typed("I don't know yet"), DAY)).toEqual([]);
  });

  it.each([
    ["I'm looking for a welding job.", "Welding job"],
    ["hey, I want to start a food truck", "Food truck"],
    ["I make candles, and soap", "Candles"],
  ])("%s is called %s", (said, name) => {
    expect(nameOf(said)).toBe(name);
  });
});

describe("somebody hiring", () => {
  it.each([
    ["I run a bakery and need a baker", "baker"],
    ["hiring a welder", "welder"],
    ["my restaurant is looking for a cook", "cook"],
    ["we want to hire a driver for my shop", "driver"],
    ["looking for a baker job", ""],
    ["I need a welder", ""],
  ])("%s", (said, role) => {
    expect(hiring(said) ?? "").toBe(role);
  });

  it("offers a posting to write, the going jobs and a room full of people", () => {
    const list = all(D, typed("I run a bakery and need a baker"), DAY);
    expect(list.map((f) => f.kind)).toEqual(["post", "room"]);
    expect(list[0]?.why).toBe(
      "2 jobs like it are open around here now, at Hertel Bread, Allen Pastry.",
    );
    expect(list[0]?.words).toContain("[pay] an hour");
    expect(list[1]?.title).toBe("Job Fair for Trades");
    expect(next(D, typed("hiring a welder"), DAY)).toEqual([]);
    expect(all(D, typed("hiring a plumber"), DAY)[0]?.why).toMatch(/^Nobody/);
  });
});

describe("what to do first", () => {
  it("tells hot sauce the license comes before the market", () => {
    const t = typed("I make hot sauce");
    const food = next(D, t, DAY).find((m) => m.id === "food");
    expect(food?.name).toBe("Food license");
    expect(food?.get?.url).toMatch(/^https:/);
    expect(food?.gains.map((f) => f.title)).toContain("Ellicott Market");
    expect(shown(t)).not.toContain("Ellicott Market");
    expect(shown({ ...t, have: ["food"] })).toContain("Ellicott Market");
  });

  it("calls the same step by the right name for a cart and for cookies", () => {
    const food = (said: string) =>
      next(D, typed(said), DAY).find((m) => m.id === "food")?.name;
    expect(food("I want to open a coffee cart that sells food")).toBe(
      "County food permit",
    );
    expect(food("I bake cookies")).toBe("Home kitchen registration");
  });

  it("only lists a license if it opens jobs, and counts them right", () => {
    const t = typed("i want to be a truck driver");
    const had = new Set(open(D, t, DAY).map((f) => f.id));
    const cdl = next(D, t, DAY).find((m) => m.id === "cdl");
    expect(cdl?.gains.map((f) => f.title)).toEqual(
      expect.arrayContaining(["CDL A Driver", "Truck Driver NON CDL"]),
    );
    expect(cdl?.gains.every((f) => !had.has(f.id))).toBe(true);
    expect(cdl?.get?.title).toBe("Study for the CDL permit test");
  });

  it("opens more when they'd take any hours", () => {
    const t = typed("part time bakery job, no nights");
    const any = next(D, t, DAY).find((m) => m.id === "anyhours");
    expect(any?.gains.map((f) => f.title)).toEqual(["Overnight Baker"]);
  });

  it("offers a year or a degree only where a posting asks", () => {
    const d = buffalo({
      jobs: [
        job({ title: "Welder", years: 1 }),
        job({ title: "Welder Trainer", degree: "required" }),
      ],
    });
    const t = start(d, "welding job, no experience", DAY);
    expect(next(d, t, DAY).map((m) => [m.id, m.gains.length])).toEqual([
      ["degree", 1],
      ["year", 1],
    ]);
  });

  it("names what stands in the way", () => {
    const t = typed("I make hot sauce");
    const market = all(D, t, DAY).find((f) => f.title === "Ellicott Market")!;
    expect(missing(t, market)).toEqual(["food"]);
    expect(needNames(D, t, market)).toEqual(["Food license"]);
  });
});

describe("today", () => {
  it("takes turns between projects, the open one first, nothing twice", () => {
    const sauce = typed("I make hot sauce", 1);
    const light = typed("Binbright, a bin light", 2);
    const s = holding(sauce, { things: [light, sauce] });
    const { cards, total } = today(D, s, DAY);
    expect(cards.slice(0, 3).map((c) => c.t.id)).toEqual(["t1", "t2", "t1"]);
    expect(new Set(cards.map((c) => c.f.id)).size).toBe(cards.length);
    expect(total).toBeGreaterThanOrEqual(cards.length);
  });

  it("stops offering what went out or was passed on", () => {
    const t = typed("I make hot sauce");
    const [first, second] = deckOf(D, t, holding(t), DAY);
    const s = holding(t, {
      out: {
        [key(t, first!)]: {
          st: "sent",
          at: DAY,
          title: first!.title,
          org: first!.org,
          kind: first!.kind,
        },
      },
      past: [key(t, second!)],
    });
    const left = deckOf(D, t, s, DAY).map((f) => f.id);
    expect(left).not.toContain(first!.id);
    expect(left).not.toContain(second!.id);
  });

  it("moves something about to close ahead of its own kind", () => {
    const t = { ...typed("a robot that shovels snow"), have: ["bench"] };
    const money = deckOf(D, t, holding(t), "2027-01-20").filter(
      (f) => f.kind === "money",
    );
    expect(money[0]?.due).toBe("2027-01-31");
  });

  it("counts a yes from a buyer as a sale, and from nobody else", () => {
    expect(yes(typed("I make candles"), "buyer")).toEqual(["sales"]);
    expect(yes(typed("a robot"), "sell")).toEqual(["yes"]);
    expect(yes(typed("I make candles"), "money")).toEqual([]);
  });
});

describe("taking one with you", () => {
  it("writes a calendar entry with the day, the hour and the place", () => {
    const night = record(D, undefined, "event", 1, DAY)!;
    const file = ics({
      ...night,
      title: "Open mic, late",
      when: { ...night.when!, end: "21:00" },
    });
    expect(file).toContain("DTSTART;TZID=America/New_York:20270105T180000");
    expect(file).toContain("DTEND;TZID=America/New_York:20270105T210000");
    expect(file).toContain("SUMMARY:Open mic\\, late");
    expect(file).toContain("LOCATION:The Mill");
    const allDay = ics({ ...night, when: { ...night.when!, start: "" } });
    expect(allDay).toContain("DTSTART;VALUE=DATE:20270105");
    expect(hour("18:30")).toBe("6:30 PM");
  });

  it("tells another agent to stop before sending", () => {
    const t = typed("I make hot sauce");
    const text = brief(t, all(D, t, DAY).find((f) => f.words)!);
    expect(text).toMatch(/stop before anything is sent/);
    expect(text).toContain("What I’m doing: I make hot sauce");
    expect(text).toContain("A start:");
    expect(brief(t, { ...record(D, t, "job", 0, DAY)!, org: "" })).not.toMatch(
      /A start|\(\)/,
    );
  });
});

describe("all of Buffalo", () => {
  it("finds the same work however it is put, and nothing that closed", () => {
    for (const q of ["welder", "welding", "welders", "weld jobs", "a WELDER"]) {
      const found = search(D, "job", q, DAY).map((i) => D.jobs[i]![1]);
      expect(found, q).toContain("Canal Side Steel");
      expect(found, q).not.toContain("Closed Shop");
    }
    expect(search(D, "event", "concert", DAY)).toEqual([]);
    expect(search(D, "job", "r&d (lead", DAY)).toEqual([]);
    expect(search(D, "job", "", DAY, true)).toEqual([]);
  });

  it("narrows by every chip it shows", () => {
    for (const kind of RECS) {
      const found = search(D, kind, "", DAY);
      const list = chips(D, kind, found);
      expect(list.length, kind).toBeGreaterThan(1);
      for (const chip of list) {
        expect(
          found.some((i) => tags(D, kind, i).includes(chip)),
          chip,
        ).toBe(true);
      }
      const grouped = groups(D, kind, found).flatMap((g) => g.ids);
      expect(grouped.sort()).toEqual([...found].sort());
    }
    expect(chips(D, "event", search(D, "event", "", DAY))[0]).toBe("Free");
  });

  it("says each record in one line", () => {
    expect(line(D, "job", 0)).toEqual({
      title: "Welder",
      sub: "Lake Street Works, Buffalo, $32 an hour",
    });
    expect(line(D, "event", 1).sub).toBe("6 PM, The Mill");
    expect(line(D, "program", 0).sub).toBe("$20K, open now");
    expect(D.places.map((_, i) => line(D, "place", i).sub)).toEqual([
      "Buffalo, taking makers",
      "Lockport, opens later",
      "Buffalo, ask them",
      "Buffalo, full now",
      "Buffalo, taking makers",
      "Buffalo, taking makers",
    ]);
  });

  it("suggests others like it, never itself, a repeat or one that closed", () => {
    const alike = like(D, "job", 0, DAY).map((i) => D.jobs[i]!);
    expect(alike.map((j) => j[0]).sort()).toEqual([
      "MIG Welder",
      "Welder Fabricator",
      "Welding Supervisor",
    ]);
    expect(like(D, "event", 1, DAY).map((i) => D.events[i]![0])).toEqual([
      "Open Mic at the Mill",
    ]);
    const loan = like(D, "program", 0, DAY).map((i) => D.funding[i]!.kind);
    expect(loan).toEqual(["Loan", "Loan"]);
    expect(like(D, "place", 0, DAY)).toEqual([1]);
  });

  it("opens any record with no project behind it", () => {
    for (const kind of RECS) {
      const f = record(D, undefined, kind, 1, DAY)!;
      expect(recOf(f)).toBe(kind);
      expect(f.needs).toEqual([]);
      expect(record(D, undefined, kind, 999, DAY)).toBeNull();
    }
    expect(record(D, typed("I make jam"), "place", 4, DAY)?.words).toMatch(
      /make it at Grant Street Kitchen/,
    );
  });

  it("adds a company up from its own listings", () => {
    const care = org(D, "Elmwood Care", DAY);
    expect(care.jobs).toHaveLength(4);
    expect(care.towns).toEqual([
      ["Buffalo", 2],
      ["Olean", 2],
    ]);
    expect(care.asks).toEqual([
      ["RN license", 2],
      ["Nurse aide certificate", 1],
    ]);
    expect(care.pay).toBe(3);
    expect(care.mark).toBe("/marks/elmwood.svg");
    /* the first week read holds everything already up, so it is not a week of hiring */
    expect(care.weeks.length).toBeLessThan(12);
    expect(org(D, "Nobody", DAY)).toMatchObject({ jobs: [], weeks: [] });
    expect(orgs(D, "al").map((o) => o.name)).toEqual([
      "Allen Pastry",
      "Canal Side Steel",
      "Old Mill Metals",
      "Main Street Dental",
    ]);
    expect(orgs(D, "e")).toEqual([]);
  });

  it("counts only what is new or near in a watch", () => {
    const watch = (kind: Rec, q: string, byOrg = false) =>
      news(D, { kind, q, org: byOrg, at: DAY }, DAY);
    const care = watch("job", "Elmwood Care", true);
    expect(care.all).toHaveLength(4);
    expect(care.fresh.map((i) => D.jobs[i]![0])).toEqual([
      "Certified Nursing Assistant (CNA)",
    ]);
    expect(watch("event", "open mic").fresh.map((i) => D.events[i]![3])) //
      .toEqual(["2026-12-26"]);
    expect(watch("program", "").fresh).toEqual([]);
    expect(watch("job", "zzzz").all).toEqual([]);
  });

  it("believes a title that says no CDL", () => {
    expect(D.jobs[jobAt("Truck Driver NON CDL")]![7]).toEqual([
      "drivers_license",
    ]);
    expect(D.jobs[jobAt("CDL A Driver")]![7]).toContain("cdl");
  });
});
