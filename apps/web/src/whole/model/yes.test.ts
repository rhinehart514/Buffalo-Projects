/** The app speaks up only when something is really ready, and never says who gets in. */
import { afterEach, describe, expect, it } from "vitest";

import { key, type Thing } from "./engine";
import { partsOf } from "./projectKinds";
import { D, DAY, holding, typed } from "@/test/whole/buffalo";
import { hear, HOLD, looked, pairs, ready, room, seen } from "./yes";

const welder = typed("looking for a welding job");
const told = (me: Record<string, string>) => holding(welder, { me });
const YES = {
  "=t1:years": "5",
  "+=t1:years": "mostly MIG",
  "=k-blueprint reading": "yes",
};
const built = (said: string): Thing => {
  const t = typed(said);
  return { ...t, told: true, have: partsOf(t).map((p) => p.id) };
};

afterEach(() => hear({}));

describe("a job hunt", () => {
  it("stays quiet until something of theirs answers something they ask", () => {
    expect(ready(D, told({}), DAY)).toEqual([]);
    const [first, ...rest] = ready(D, told(YES), DAY);
    expect(first?.f.title).toBe("Welder");
    expect(first?.full).toBe(true);
    expect(first?.pairs[0]).toEqual({
      key: "years",
      you: "5 years of this work, mostly MIG",
      them: "Minimum of two (2) years of welding experience required",
      quote: true,
    });
    expect(rest.length).toBeLessThan(HOLD);
  });

  it("speaks when one question is left, and names it", () => {
    const [first] = ready(D, told({ "=t1:years": "5" }), DAY);
    expect(first).toMatchObject({
      full: false,
      left: { name: "Blueprint reading" },
    });
  });

  it("never offers something they said no to", () => {
    const list = ready(
      D,
      told({ "=t1:years": "0", "=k-blueprint reading": "yes" }),
      DAY,
    );
    expect(list.map((x) => x.f.title)).not.toContain("Welder");
  });

  it("holds to the town they asked for", () => {
    const s = {
      ...told({ ...YES, "=car": "yes", "=s-night": "yes" }),
      want: { t1: [{ kind: "job" as const, fil: { town: "Lockport" } }] },
    };
    expect(ready(D, s, DAY).map((x) => x.f.title)).toEqual([
      "Welder Fabricator",
    ]);
  });

  it("drops one that went out or was passed on", () => {
    const [first] = ready(D, told(YES), DAY);
    const past = [key(welder, first!.f)];
    expect(ready(D, { ...told(YES), past }, DAY).map((x) => x.f.id))
      .not //
      .toContain(first!.f.id);
  });

  it("says a rule in their words, not as a verdict", () => {
    const list = pairs(
      {
        asks: [
          {
            a: {
              key: "q1",
              name: "Owners",
              q: "",
              by: "them",
              quote: "Owners",
            },
            is: "yes",
          },
          { a: { key: "years", name: "", q: "", by: "read" }, is: "yes" },
        ],
        yes: 2,
        open: 0,
        no: 0,
        hard: 2,
      },
      welder,
      told({ "=t1:years": "1" }),
    );
    expect(list.map((p) => p.you)).toEqual([
      "You said that’s you",
      "A year of this work",
    ]);
    expect(JSON.stringify(ready(D, told(YES), DAY))).not.toMatch(
      /you qualify|eligible/i,
    );
  });

  it("says what it went through", () => {
    expect(looked(D, DAY)).toEqual({
      jobs: D.jobs.length - 1,
      programs: D.funding.length,
      places: D.places.length,
    });
  });
});

describe("something they are building", () => {
  it("Binbright gets one buyer and one room, and no optics money for being a light", () => {
    const light = built("Binbright, a bin light");
    const list = ready(D, holding(light), DAY);
    const kinds = list.map((x) => x.f.kind);
    expect(kinds).toHaveLength(new Set(kinds).size);
    expect(kinds).toEqual(expect.arrayContaining(["buyer", "room"]));
    expect(list.map((x) => x.f.id).join()).not.toMatch(/luminate/);
    for (const { build, f } of list) {
      expect(f.far).toBeFalsy();
      expect(build?.why).toBe(f.why);
    }
  });

  it("splits what is done from what is left", () => {
    const light: Thing = {
      ...typed("a robot that shovels snow"),
      told: true,
      have: ["bench"],
    };
    const prize = ready(D, holding(light), DAY).find(
      (x) => x.f.id === "o:tindie-ai-hardware-challenge",
    );
    expect(prize?.build?.rows).toEqual([
      { you: "It works on the bench", them: "A working physical build" },
    ]);
    expect(prize?.build?.todo).toContain("Test results");
  });

  it("offers nothing to somebody who hasn't said what exists", () => {
    expect(ready(D, holding(typed("I'm in a band")), DAY)).toEqual([]);
  });

  it("moves to the next once one is passed on, and lets go of what closed", () => {
    const band = built("I'm in a band");
    const [first] = ready(D, holding(band), DAY);
    const after = ready(D, holding(band, { past: [key(band, first!.f)] }), DAY);
    expect(after.map((x) => x.f.id)).not.toContain(first!.f.id);
    for (const { f } of ready(D, holding(band), "2027-06-01")) {
      expect((f.due ?? "9") >= "2027-06-01").toBe(true);
    }
  });
});

describe("what to say in the room", () => {
  const log = [
    { t: "t1", at: "2026-12-24", what: "Called two shops", you: true },
    { t: "t1", at: "2026-12-10", what: "Wrote a resume", you: true },
    { t: "t1", at: DAY, what: "Started here" },
    { t: "t2", at: DAY, what: "Something else", you: true },
  ];
  const push = (at: string) => ({
    id: at,
    at,
    kind: "push" as const,
    what: "Fixed the door",
    raw: "",
    url: "https://example.org",
  });

  it("is the last week, with what was seen kept apart from what was said", () => {
    hear({ t1: [push("2026-12-25")] });
    const r = room(
      holding(welder, { log, stuck: { t1: "Reading pay" } }),
      welder,
      DAY,
    );
    expect(r.since).toBe("2026-12-19");
    expect(r.did.map((x) => [x.what, x.saw])).toEqual([
      ["Fixed the door", true],
      ["Called two shops", false],
    ]);
    expect(r.stuck).toBe("Reading pay");
  });

  it("goes back to the last thing seen after a quiet stretch", () => {
    hear({ t1: [push("2026-12-01")] });
    const r = room(holding(welder), welder, DAY);
    expect(r.since).toBe("2026-12-01");
    expect(r.did).toHaveLength(1);
    expect(r.stuck).toBe("");
    expect(seen(undefined)).toEqual([]);
  });
});
