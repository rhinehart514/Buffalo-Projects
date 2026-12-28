/** The pages' filters, the same list as an agent's call, and plain questions turned into calls. */
import { describe, expect, it } from "vitest";

import { search } from "./engine";
import {
  AMOUNTS,
  answer,
  callFor,
  cash,
  cents,
  covers,
  dealOf,
  eventsIn,
  filFrom,
  hoursOf,
  ink,
  jobsIn,
  kindOfTool,
  listIn,
  moneyIn,
  paste,
  payCols,
  payOf,
  placesIn,
  plain,
  record,
  spot,
  topicId,
  topicName,
  unspot,
  type Fil,
} from "./lists";
import { D, DAY } from "@/test/whole/buffalo";
import { understand } from "./want";

const titles = (f: Fil) => jobsIn(D, f, DAY).map((i) => D.jobs[i]![0]);
const first = (said: string, day = DAY) => {
  const { kind, fil } = understand(said, D, day)[0]!;
  return callFor(kind, fil, D);
};

describe("pay", () => {
  it("reads only what the employer posted", () => {
    expect(payOf(D.jobs[1]!)).toEqual({ lo: 26, hi: 30, unit: "hour" });
    expect(payOf(D.jobs[5]!)).toEqual({ lo: 90000, hi: 110000, unit: "year" });
    expect(payOf(D.jobs[3]!)).toBeNull();
    const odd = structuredClone(D.jobs[0]!);
    odd[3] = ["Negotiable", "an hour"];
    expect(payOf(odd)).toBeNull();
  });

  it("puts each paid job in one column and leaves the rest out", () => {
    const every = search(D, "job", "", DAY);
    for (const unit of ["hour", "year"] as const) {
      const held = payCols(D, every, unit).flatMap((c) => c.ids);
      expect(held.sort()).toEqual(
        every.filter((i) => payOf(D.jobs[i]!)?.unit === unit).sort(),
      );
    }
  });

  it("says money the way people do", () => {
    expect([950, 12500, 1500000].map(cash)).toEqual(["$950", "$13K", "$1.5M"]);
    expect(cents("$19.5")).toBe("$19.50");
    expect(cents("$1.5M")).toBe("$1.5M");
  });
});

describe("filters", () => {
  it("keeps a pay floor and a ceiling", () => {
    expect(titles({ unit: "hour", lo: 31 })).toEqual([
      "Welder",
      "CNC Machinist",
      "Registered Nurse",
      "CDL A Driver",
    ]);
    expect(titles({ unit: "hour", hi: 19 })).toEqual([
      "Patient Care Aide",
      "Baker",
    ]);
    expect(titles({ unit: "year", lo: 60000 })).toEqual(["Welding Supervisor"]);
  });

  it("keeps the rest of what was asked", () => {
    expect(titles({ town: "Olean" })).toHaveLength(2);
    expect(titles({ nodeg: true, q: "weld" })).toHaveLength(2);
    expect(titles({ shift: "night" })).not.toContain("Baker");
    expect(titles({ no: ["night"], q: "baker" })).toEqual(["Baker"]);
    expect(titles({ job: "part_time" })).toHaveLength(3);
  });

  it("orders events by day, places by who is taking people", () => {
    const days = eventsIn(D, {}, DAY).map((i) => D.events[i]![3]);
    expect(days).toEqual([...days].sort());
    expect(eventsIn(D, { topic: "Music" }, DAY)).toHaveLength(3);
    expect(eventsIn(D, { from: "2027-01-06", to: "2027-01-07" }, DAY)) //
      .toHaveLength(2);
    const where = (f: Fil) => placesIn(D, f, DAY).map((i) => D.places[i]!.id);
    expect(where({ makes: "crafts" }).at(-1)).toBe("full-shop");
    expect(where({ town: "Lockport" })).toEqual(["lockport-market"]);
    expect(where({ taking: true, kind: "kitchen" })).toEqual(["grant-kitchen"]);
  });

  it("only matches an amount a page names", () => {
    const ids = (f: Fil) => moneyIn(D, f, DAY).map((i) => D.funding[i]!.id);
    expect(ids({ need: 5000 })).toContain("wedi-microloans");
    expect(ids({ need: 5000 })).not.toContain("buffalo-angels");
    expect(ids({ need: 100 })).not.toContain("wedi-microloans");
    expect(ids({ kind: "investment" })).toHaveLength(2);
    expect(covers(undefined, 5000)).toBe(false);
  });

  it("knows what kind of money it is", () => {
    const deal = (kind: string) =>
      dealOf(D.funding.find((f) => f.kind === kind)!);
    expect(["Grant", "Loan", "Investment", "Program"].map(deal)).toEqual([
      "keep",
      "back",
      "share",
      "help",
    ]);
  });

  it("puts bigger amounts further along, and reads them back", () => {
    expect([spot(0), spot(500), spot(9e9)]).toEqual([0, 0, 1]);
    for (const a of Object.values(AMOUNTS)) {
      expect(a.lo).toBeLessThanOrEqual(a.hi);
      expect(Math.abs(unspot(spot(a.hi)) - a.hi) / a.hi).toBeLessThan(0.1);
    }
  });
});

describe("the call an agent makes for the same list", () => {
  const same: [Parameters<typeof callFor>[0], Fil][] = [
    ["job", { q: "nurse", town: "Olean", unit: "hour", lo: 30, nodeg: true }],
    ["job", { unit: "hour", shift: "night", job: "part_time", fresh: true }],
    ["event", { topic: "Small business", from: DAY, to: "2027-01-20" }],
    ["program", { kind: "grant" }],
    [
      "place",
      { makes: "food", town: "Lockport", taking: true, kind: "market" },
    ],
  ];
  it.each(same)("%s filters survive the trip", (kind, f) => {
    const call = callFor(kind, f, D);
    expect(kindOfTool(call.tool)).toBe(kind);
    expect(filFrom(call.tool, call.args, D)).toEqual(f);
    expect(listIn(D, kind, f, DAY)).toEqual(
      listIn(D, kind, filFrom(call.tool, call.args, D), DAY),
    );
  });

  it("owns up to what the call can't say", () => {
    expect(callFor("job", { no: ["night"] }, D).not).toMatch(/leave a shift/);
    expect(callFor("job", { hi: 20 }, D).not).toMatch(/top end/);
    expect(callFor("program", { need: 5000 }, D).not).toMatch(/by amount/);
    expect(callFor("job", {}, D)["not"]).toBeUndefined();
  });

  it("drops what an agent made up", () => {
    expect(
      filFrom(
        "find_places_to_sell",
        { makes: "bombs", town: "Atlantis", status: 4 },
        D,
      ),
    ).toEqual({});
    expect(
      filFrom(
        "search_events",
        { topic: [], from: "soon", to: "2027-01-01" },
        D,
      ),
    ).toEqual({ to: "2027-01-01" });
    expect(filFrom("search_jobs", { minPay: -4, shift: "dawn" }, D)).toEqual({
      unit: "hour",
    });
  });

  it("keeps an employer or a place it doesn't know as words to look for", () => {
    const f = (args: Parameters<typeof filFrom>[1]) =>
      filFrom("search_jobs", args, D);
    expect(f({ query: "aide", employer: "Elmwood Care" }).q).toBe(
      "aide Elmwood Care",
    );
    expect(f({ location: "Elmira" }).q).toBe("Elmira");
    expect(f({ location: "Olean, NY" })).toMatchObject({ town: "Olean" });
    expect(f({ location: "Buffalo area" }).q).toBeUndefined();
    expect(f({ minPay: 60000 }).unit).toBe("year");
    expect(f({ compensationPeriod: "year" }).unit).toBe("year");
  });

  it("writes it out to copy, with nothing empty in it", () => {
    const call = first("welding jobs");
    expect(ink(call)).toBe('search_jobs(query: "welding")');
    expect(paste(call)).toContain("https://buffaloprojects.com/mcp");
  });

  it("says a call back in plain words", () => {
    expect(
      plain({
        query: "welder",
        minPay: 25,
        compensationPeriod: "hour",
        noDegreeRequired: true,
        location: "Olean",
        fresh: false,
      }),
    ).toBe("“welder”, from $25 an hour, no degree, in Olean");
    expect(plain({ topic: ["small-business"], from: DAY, to: DAY })).toBe(
      "small business, Dec 26",
    );
    expect(plain({ from: DAY, to: "2027-01-02" })).toBe("Dec 26 to Jan 2");
    expect(plain({ from: DAY })).toBe("from Dec 26");
    expect(plain({ to: DAY, newSince: DAY })).toBe(
      "until Dec 26, new since Dec 26",
    );
    expect(plain({ makes: "farm", kind: "market", status: "taking" })).toBe(
      "farm goods, market, taking makers",
    );
    expect(plain({ employer: "Acme", minPay: 5e4, compensationPeriod: "year" })) //
      .toBe("Acme, from $50,000 a year");
  });

  it("hands back a few records with where they came from", () => {
    const care = answer(D, "job", [0, 3], 1);
    expect(care).toMatchObject({ total: 2, checked: "2026-12-25" });
    expect(care.results).toEqual([
      expect.objectContaining({
        id: "job:0",
        pay: "$32 an hour (posted by the employer)",
      }),
    ]);
    expect(answer(D, "job", [3]).results[0]).toMatchObject({ pay: null });
    expect(answer(D, "event", [6]).results[0]).toMatchObject({ time: null });
    expect(answer(D, "program", [0]).results[0]).toMatchObject({
      award: "Loans from $500 to $20,000",
      whoCanApply: ["Applicants must have been turned down by a bank"],
    });
    expect(answer(D, "program", [1]).results[0]).toMatchObject({ award: null });
    expect(answer(D, "place", [0]).results[0]).toMatchObject({
      town: "Buffalo",
      status: "taking",
    });
  });
});

describe("plain questions", () => {
  it.each([
    "who's hiring welders",
    "welding jobs",
    "any welder openings?",
    "I need work as a welder",
    "welder",
    "hiring welder right now",
  ])("%s finds welding", (said) => {
    const call = first(said);
    expect(call.tool).toBe("search_jobs");
    expect(jobsIn(D, filFrom(call.tool, call.args, D), DAY).length) //
      .toBeGreaterThan(2);
  });

  it.each([
    "jobs over $30 an hour",
    "jobs that pay 30 an hour",
    "work paying at least $30",
    "$30 per hour jobs no degree",
    "30 dollars jobs",
  ])("%s is a floor of $30 and no search word", (said) => {
    expect(first(said).args).toMatchObject({
      minPay: 30,
      compensationPeriod: "hour",
    });
    expect(first(said).args).not.toHaveProperty("query");
  });

  it.each([
    ["who gives grants?", "grant"],
    ["any grant money", "grant"],
    ["small business grants", "grant"],
    ["where can I borrow money", "loan"],
    ["find me investors to invest", "investment"],
    ["is there an accelerator", "accelerator"],
    ["an incubator near me", "incubator"],
    ["funding", undefined],
  ])("%s asks for money: %s", (said, kind) => {
    expect(first(said).tool).toBe("search_funding");
    expect(first(said).args["kind"]).toBe(kind);
  });

  it.each([
    ["where can I sell hot sauce", "food"],
    ["who will sell my cookies", "food"],
    ["sell my jam near me", "food"],
    ["sell flowers", "farm"],
    ["sell my paintings", "art"],
    ["sell candles", "crafts"],
    ["sell stuff", undefined],
  ])("%s looks for places that take %s", (said, makes) => {
    expect(first(said).tool).toBe("find_places_to_sell");
    expect(first(said).args["makes"]).toBe(makes);
  });

  it("hears a kitchen, a town and who is open now", () => {
    expect(first("shared kitchen open now in Lockport").args).toEqual({
      town: "Lockport",
      kind: "kitchen",
      status: "taking",
    });
    expect(first("baker jobs in Buffalo").args["location"]).toBe("Buffalo");
    expect(first("jobs that pay 60k").args["compensationPeriod"]).toBe("year");
  });

  it.each([
    ["what's on this weekend", DAY, "2026-12-27", DAY],
    ["anything happening this weekend?", DAY, "2026-12-27", DAY],
    ["weekend stuff to do", "2026-12-27", "2026-12-27", "2026-12-27"],
    ["events this weekend", "2027-01-02", "2027-01-03", "2026-12-28"],
    ["what's on tonight", DAY, DAY, DAY],
    ["events tomorrow", "2026-12-27", "2026-12-27", DAY],
    ["workshops this week", DAY, "2027-01-01", DAY],
  ])("%s runs %s to %s when it is asked on %s", (said, from, to, day) => {
    const call = first(said, day);
    expect(call.tool).toBe("search_events");
    expect(call.args).toMatchObject({ from, to });
  });

  it.each([
    ["concerts", "music"],
    ["founder meetups", "startups"],
    ["software meetup", "tech"],
    ["kids events", "family"],
    ["networking events", "networking"],
    ["free events", "free"],
    ["business workshops", "small-business"],
    ["gallery events", "arts-culture"],
  ])("%s is about %s", (said, topic) => {
    expect(first(said).args["topic"]).toEqual([topic]);
  });
});

describe("what a source did and didn't say", () => {
  const day = (x: string) => x;
  it("never fills a gap in", () => {
    const told = record(D, "job", 0, day);
    expect(told.said.map((x) => `${x.label}: ${x.text}`)).toEqual([
      "Pay: $32 an hour",
      "Where: Buffalo",
      "Hours: Full-time, Days",
      "Degree: Not asked for",
    ]);
    expect(told.silent).toEqual(["When it closes"]);
    expect(told.seen).toBe("2026-12-24");
    expect(record(D, "job", 3, day).silent).toEqual([
      "What it pays",
      "Whether you need a degree",
    ]);
    const degree = (i: number) =>
      record(D, "job", i, day).said.find((x) => x.label === "Degree")?.text;
    expect([degree(8), degree(14)]).toEqual(["Asks for one", "Nice to have"]);
  });

  it("says what an event, a program and a place leave out", () => {
    expect(record(D, "event", 6, day).silent).toEqual([
      "What time it starts",
      "What it costs",
    ]);
    expect(record(D, "event", 0, day).silent).toEqual([]);
    expect(record(D, "program", 1, day).silent).toEqual(["How much it gives"]);
    expect(record(D, "program", 0, day).silent).toEqual([]);
    expect(record(D, "place", 2, day).silent).toEqual([
      "Whether it’s taking new makers",
      "What a spot costs",
    ]);
    expect(record(D, "place", 0, day).said).toEqual([
      {
        label: "Cost",
        text: "$20 a day",
        by: "them",
        quote: "Stalls are $20 a day",
      },
    ]);
  });

  it("names topics and hours in words", () => {
    expect(topicName(topicId("Small business"))).toBe("Small business");
    expect(topicName("tech")).toBe("Tech");
    const odd = structuredClone(D.jobs[0]!);
    odd[5] = "";
    odd[9] = ["on_call"];
    expect(hoursOf(odd)).toBe("on-call");
  });
});
