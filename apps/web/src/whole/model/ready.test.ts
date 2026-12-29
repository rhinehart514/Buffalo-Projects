/** What a posting asks, beside what somebody has said. Nothing counts until they say it. */
import { describe, expect, it } from "vitest";

import { all, record, type Thing } from "./engine";
import {
  answer,
  around,
  asks,
  draft,
  forAgent,
  groupOf,
  honest,
  jobAsks,
  known,
  letter,
  profile,
  question,
  skillName,
  slot,
  stand,
  tally,
  yearsIn,
  type Ask,
  type Me,
} from "./ready";
import { D, DAY, job, typed } from "@/test/whole/buffalo";

const welder = typed("looking for a welding job");
const jobs = all(D, welder, DAY).filter((f) => f.kind === "job");
const find = (title: string, t: Thing = welder) =>
  record(
    D,
    t,
    "job",
    D.jobs.findIndex((j) => j[0] === title),
    DAY,
  )!;
const ask = (key: string, n?: number): Ask => ({
  key,
  n,
  name: key,
  q: "",
  by: "them",
});

describe("reading a posting", () => {
  it.each([
    ["Minimum of three (3) years of experience in purchasing", 3],
    ["2-3 years of successful sales experience", 2],
    ["5+ years experience preferred", 5],
    ["one year of related work experience", 1],
    ["Must be 18 years old to work here", undefined],
    ["9 months experience within the past 3 years", undefined],
    ["We have served the industry for over 50 years", undefined],
    ["25 years of experience in the field", undefined],
    ["Two years of college", undefined],
  ])("%s", (says, years) => {
    expect(yearsIn([says])?.n).toBe(years);
  });

  it("lets the years they insist on win over the years they'd like", () => {
    expect(yearsIn(["5+ years experience preferred"])?.soft).toBe(true);
    expect(
      yearsIn([
        "5+ years experience preferred",
        "2 years of work experience required",
      ]),
    ).toMatchObject({ n: 2, soft: false, name: "2 years of this work" });
  });

  it("quotes the one line that says it", () => {
    const page =
      "We are a family shop.\n* Must have a CDL A license\n* Bring lunch";
    expect(around(page, /cdl/i)).toBe("Must have a CDL A license");
    const long = `${"We load and unload freight all day and ".repeat(4)}you must hold a CDL ${"and you will drive around the county ".repeat(6)}`;
    const cut = around(long, /cdl/i);
    expect(cut).toMatch(/^….*CDL.*…$/);
    expect(cut.length).toBeLessThan(260);
  });

  it("lists each ask once, in words a person uses", () => {
    for (const j of D.jobs) {
      const keys = jobAsks(j).map((a) => a.key);
      expect(new Set(keys).size).toBe(keys.length);
    }
    expect(jobAsks(D.jobs[0]!).map((a) => [a.key, a.soft])).toEqual([
      ["years", false],
      ["k-blueprint reading", false],
      ["k-forklift", true],
    ]);
    const office = jobAsks(D.jobs[15]!).map((a) => a.q);
    expect(office).toEqual([
      "Do you know Microsoft Office?",
      "Do you speak Spanish?",
      "Do you have a high school diploma or GED?",
    ]);
  });

  it("marks what a model read apart from what the page says", () => {
    const asked = jobAsks(
      job({
        title: "Driver",
        needs: ["cdl", "drivers_license", "bls"],
        shifts: ["night", "weekend", "on_call"],
        degree: "preferred",
        says: [
          "BLS preferred",
          "Access to a reliable vehicle",
          "Background check required",
        ],
        skills: [
          ["cpr", 2],
          ["first aid", 2],
          ["american sign language", 1],
          ["rn license", 1],
        ],
      }),
    );
    expect(asked.map((a) => [a.key, a.by, !!a.soft])).toEqual(
      [
        ["cdl", "read", false],
        ["bls", "them", true],
        ["k-first aid", "them", false],
        ["k-american sign language", "them", true],
        ["degree", "read", true],
        ["car", "them", false],
        ["screen", "them", false],
        ["s-night", "read", false],
        ["s-weekend", "read", false],
        ["s-on_call", "read", false],
      ].flatMap((x) => (x[0] === "k-first aid" ? [x] : [x])),
    );
    expect(skillName("sql")).toBe("SQL");
  });

  it("puts a loan's rules in shared questions, and a place's too", () => {
    const loan = record(D, undefined, "program", 0, DAY)!;
    expect(asks(D, loan).map((a) => a.key)).toEqual(["bank", "plan"]);
    const small = "Open to businesses with five or fewer employees";
    const facts = [{ label: "Who can apply", quote: small }];
    expect(asks(D, { ...loan, facts })).toMatchObject([
      { key: "micro", by: "them", quote: small },
    ]);
    const shelf = { ...record(D, undefined, "place", 2, DAY)!, needs: ["tax"] };
    expect(asks(D, shelf).map((a) => a.key)).toEqual(["tax"]);
    expect(asks(D, record(D, undefined, "event", 1, DAY)!)).toEqual([]);
  });

  it("asks every rule one line carries, not only the first", () => {
    const loan = record(D, undefined, "program", 0, DAY)!;
    const quote = "Applicants must have a business plan and proof of insurance";
    const facts = [{ label: "Who can apply", quote }];
    expect(
      asks(D, { ...loan, facts, needs: [] })
        .map((a) => a.key)
        .sort(),
    ).toEqual(["ins", "plan"]);
  });

  it("asks a rule nobody else has in the page's own words", () => {
    const loan = record(D, undefined, "program", 0, DAY)!;
    const says = "Owners must be residents of the East Side of the city";
    const [only] = asks(D, {
      ...loan,
      facts: [
        { label: "Who can apply", quote: says },
        { label: "Who can apply", quote: "Too short" },
        { label: "Award", quote: "Owners must read this" },
        { label: "Cost" },
      ],
    });
    expect(only).toMatchObject({ q: "Is this you?", quote: says });
    expect(only?.key).toMatch(/^q/);
  });
});

describe("where somebody stands", () => {
  it("counts nothing until they say it", () => {
    for (const f of jobs) {
      const s = stand(D, f, welder, {});
      expect(s.yes).toBe(0);
      expect(groupOf(s)).not.toBe("all");
    }
  });

  it("shares a license across projects but keeps years with the work", () => {
    const nurse = typed("looking for a nursing job", 2);
    const me = { "=cdl": "yes", "=degree": "yes", "=t1:years": "4" };
    expect(answer(me, nurse, ask("drivers_license"))).toBe("yes");
    expect(answer(me, nurse, ask("hs"))).toBe("yes");
    expect(answer(me, nurse, ask("years", 2))).toBe("");
    expect(answer(me, welder, ask("years", 2))).toBe("yes");
    expect(answer(me, welder, ask("years", 5))).toBe("short");
    expect(answer(me, welder, ask("k-welding"))).toBe("yes");
    expect(answer(me, welder, ask("k-excel"))).toBe("");
  });

  it("sorts openings into all, ask, short and nothing said", () => {
    const f = find("Welder");
    const at = (me: Me) => groupOf(stand(D, f, welder, me));
    expect(at({ "=t1:years": "3", "=k-blueprint reading": "yes" })).toBe("all");
    expect(at({ "=t1:years": "3" })).toBe("ask");
    expect(at({ "=t1:years": "1" })).toBe("short");
    expect(groupOf(stand(D, find("MIG Welder"), welder, {}))).toBe("silent");
  });

  it("asks the question that settles the most, until there are none", () => {
    let me: Me = {};
    let settled = 0;
    for (let turn = 0; turn < 12; turn++) {
      const next = question(tally(D, jobs, welder, me));
      if (!next) {
        break;
      }
      expect(next.is).toBe("");
      me = {
        ...me,
        [slot(welder, next.a.key)]: next.a.key === "years" ? "9" : "yes",
      };
      const now = jobs.filter(
        (f) => groupOf(stand(D, f, welder, me)) === "all",
      ).length;
      expect(now).toBeGreaterThanOrEqual(settled);
      settled = now;
    }
    expect(question(tally(D, jobs, welder, me))).toBeUndefined();
    expect(settled).toBeGreaterThan(1);
    const years = tally(D, jobs, welder, me).find((x) => x.a.key === "years");
    expect(years).toMatchObject({ is: "yes", spread: [2] });
  });
});

describe("the note", () => {
  const me: Me = {
    "=t1:years": "4",
    "+=t1:years": "mostly MIG",
    "=k-blueprint reading": "no",
    "=k-cnc": "yes",
    "+=k-cnc": "two years on a Haas",
    "=k-forklift": "yes",
    "=car": "yes",
    "=s-night": "yes",
    "your name": "Sample Pat",
  };

  it("says only what was answered", () => {
    for (const f of jobs) {
      const note = draft(D, f, welder, me);
      const text = letter(note.bits);
      expect(text).not.toMatch(/blueprint|undefined|NaN/i);
      expect(text).toContain("I’ve done this work for 4 years, mostly MIG.");
      expect(text).toContain("Sample Pat\n[your phone or email]");
      for (const left of note.left) {
        expect(note.bits.some((b) => b.key === left.key)).toBe(false);
      }
    }
    const shop = draft(D, find("Welder"), welder, me);
    expect(shop.out.map((a) => a.key)).toEqual(["k-blueprint reading"]);
    expect(letter(shop.bits)).toContain("I know forklifts.");
    expect(letter(draft(D, find("Welder Fabricator"), welder, me).bits)) //
      .toMatch(/work nights\. I have a sure way to get there\./);
    expect(letter(draft(D, find("CNC Machinist"), welder, me).bits)) //
      .toContain("On CNC: two years on a Haas.");
  });

  it("names licenses and a degree plainly", () => {
    const nurse = typed("looking for a nursing job", 2);
    const text = letter(
      draft(D, find("Registered Nurse", nurse), nurse, {
        "=rn": "yes",
        "+=rn": "licensed since 2019",
        "=degree": "yes",
        "=t2:years": "1",
      }).bits,
    );
    expect(text).toContain("I’ve done this work for a year.");
    expect(text).toContain("I have an RN license and a degree. licensed since");
  });

  it("never carries years to a different kind of work", () => {
    const i = D.jobs.findIndex((j) => j[0] === "Office Assistant");
    const off = { ...welder, off: `j${i}` };
    const text = letter(draft(D, find("Office Assistant", off), off, me).bits);
    expect(text).not.toMatch(/years|MIG/);
    const both = { ...me, [slot(off, "years")]: "2" };
    expect(answer(both, off, ask("years", 2))).toBe("yes");
    expect(known(both, welder).filter((x) => /year/.test(x.name))).toHaveLength(
      1,
    );
  });

  it("refuses a rewording with a number nobody gave", () => {
    const ours =
      "I’ve done this work for 4 years, mostly MIG at a shop in Lockport. When could we talk? 716 555 0100";
    expect(honest(ours, ours.replace("When could we", "Could we"))).toBe(true);
    expect(honest(ours, ours.replace("4 years", "6 years"))).toBe(false);
    expect(honest(ours, "Hi.")).toBe(false);
    expect(honest(ours, ours.repeat(3))).toBe(false);
  });

  it("tells an agent the no's too, and not to send", () => {
    const text = profile(
      {
        "=t1:years": "4",
        "=s-night": "no",
        "=bls": "yes",
        "+=bls": "expires in May",
        "=ins": "yes",
        "=q123": "yes",
        "=nonsense": "yes",
        "=t2:years": "9",
      },
      welder,
    );
    expect(text).toContain("- 4 years of this work");
    expect(text).toContain("- BLS card. expires in May");
    expect(text).toContain("- Insurance");
    expect(text).toMatch(/can’t do:\n- Nights/);
    expect(text).not.toMatch(/9 years|nonsense/);
    expect(text).toMatch(/Don’t send anything/);
  });

  it("gives an agent each ask with the answer beside it", () => {
    const text = forAgent(D, find("Welder"), welder, {
      "=t1:years": "1",
      "=k-forklift": "yes",
    });
    expect(text).toContain("- 2 years of this work: they ask 2, I have 1");
    expect(text).toContain("- Blueprint reading: ask me");
    expect(text).toContain("- Forklifts (nice to have): yes");
    expect(forAgent(D, find("Welder"), welder, me)).toContain("yes, 4 years");
    expect(forAgent(D, find("MIG Welder"), welder, {})).toBe("");
  });
});
