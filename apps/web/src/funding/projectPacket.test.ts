import {
  COMPANY_PLACES,
  COMPANY_SECTORS,
  type CompanyFactLine,
  type CompanyFacts,
} from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { FUNDING_SECTORS, type FundingProgram } from "./contracts";
import { FUNDING_PLACES } from "./fit";
import {
  fundingAnswersOf,
  fundingOverview,
  fundingPacket,
  type PacketInput,
} from "./projectPacket";

const QUOTE_PLACE = "Applicants must be located in Erie County, New York.";
const QUOTE_TEAM = "Companies with 10 or fewer employees may apply.";

function program(id: string, rules: FundingProgram["rules"]): FundingProgram {
  return {
    id,
    name: `Program ${id}`,
    organizer: { name: "An organizer", url: "https://organizer.example.test/" },
    kind: "grant",
    summary: "A grant for small companies.",
    sourceUrl: `https://organizer.example.test/${id}`,
    applyUrl: null,
    status: "rolling",
    deadline: null,
    opensAt: null,
    facts: [
      { field: "location", text: "Erie County only.", quote: QUOTE_PLACE },
      { field: "eligibility", text: "Ten or fewer people.", quote: QUOTE_TEAM },
    ],
    rules,
    checkedAt: "2026-12-07",
  };
}

const placeRule = {
  kind: "place",
  places: ["erie"],
  line: "Only for Erie County.",
  quote: QUOTE_PLACE,
} as const;
const teamRule = {
  kind: "max-team",
  max: 10,
  line: "Ten or fewer people.",
  quote: QUOTE_TEAM,
} as const;

function input(
  facts: CompanyFacts,
  texts: Record<string, string> = {},
  submissions: PacketInput["submissions"] = [],
): PacketInput {
  const lines: CompanyFactLine[] = Object.entries(texts).map(([key, text]) => ({
    key: key as CompanyFactLine["key"],
    line: {
      id: key,
      section: "company",
      text,
      by: { kind: "person", id: "jo" },
      at: "2026-12-08T12:00:00.000Z",
      state: "kept",
    },
  }));
  return {
    company: { facts, lines },
    evidence: [
      {
        what: "Deploy",
        detail: "v2 live",
        sourceUrl: "https://app.example.test/",
        checkedAt: "2026-12-08T10:00:00.000Z",
      },
    ],
    submissions,
    today: "2026-12-08",
  };
}

describe("a project's funding packet", () => {
  it("decides on the same places and sectors as /funding", () => {
    expect([...COMPANY_PLACES]).toEqual([...FUNDING_PLACES]);
    expect([...COMPANY_SECTORS]).toEqual([...FUNDING_SECTORS]);
  });

  it("answers an age only when every month of a bare year agrees", () => {
    expect(
      fundingAnswersOf({ founded: { year: 2025, month: 3 } }, "2026-12-08").age,
    ).toBe("under-4y");
    expect(
      fundingAnswersOf({ founded: { year: 2026, month: null } }, "2026-12-08")
        .age,
    ).toBeUndefined();
    expect(
      fundingAnswersOf({ founded: { year: 2020, month: null } }, "2026-12-08")
        .age,
    ).toBe("4y-plus");
    expect(fundingAnswersOf({ raised: 0, teamSize: 12 }, "2026-12-08")).toEqual(
      {
        raised: "none",
        team: "10-100",
      },
    );
  });

  it("takes a start year alone as started, and asks for the month only when a rule turns on it", () => {
    const operating = {
      kind: "operating",
      line: "Only for businesses already operating.",
      quote: QUOTE_TEAM,
    } as const;
    const young = {
      kind: "max-age",
      under: "4y",
      line: "In business fewer than 4 years.",
      quote: QUOTE_TEAM,
    } as const;
    const read = (
      rule: FundingProgram["rules"][number],
      founded: CompanyFacts["founded"],
      today: string,
    ) =>
      fundingOverview([program("one", [rule])], {
        ...input(founded ? { founded } : {}),
        today,
      });
    const year = (value: number, month: number | null = null) => ({
      year: value,
      month,
    });
    const fit = (...args: Parameters<typeof read>) =>
      read(...args).programs[0]?.fit;

    expect(fit(operating, undefined, "2026-12-24")).toBe("unknown");
    expect(fit(operating, "not-started", "2026-12-24")).toBe("not-for-you");
    for (const [founded, today] of [
      [year(2026), "2026-12-24"],
      [year(2027), "2027-01-15"],
      [year(2023), "2027-01-15"],
    ] as const) {
      expect(fit(operating, founded, today)).toBe("open");
      expect(read(operating, founded, today).missing).toEqual([]);
    }
    // A start still ahead is not in business yet.
    expect(fit(operating, year(2027, 3), "2026-12-24")).toBe("not-for-you");
    expect(fit(operating, year(2027), "2026-12-24")).toBe("not-for-you");

    expect(fit(young, year(2026), "2026-12-24")).toBe("open");
    expect(fit(young, year(2023, 6), "2027-01-15")).toBe("open");
    expect(fit(young, year(2022), "2027-01-15")).toBe("not-for-you");
    // 2023 could be either side of four years: only the month decides it.
    const split = read(young, year(2023), "2027-01-15");
    expect(split.programs[0]?.fit).toBe("unknown");
    expect(split.missing[0]?.answerAs).toMatch(/^founded: YYYY-MM /u);
  });

  it("answers each requirement from a confirmed fact, or asks it once", () => {
    const packet = fundingPacket(
      program("erie-grant", [placeRule, teamRule]),
      input({ place: "buffalo-city" }, { place: "place: buffalo-city" }),
    );
    expect(packet.fit).toBe("unknown");
    expect(packet.requirements).toEqual([
      expect.objectContaining({
        quote: QUOTE_PLACE,
        state: "pass",
        answeredBy: expect.objectContaining({
          key: "place",
          text: "place: buffalo-city",
          confirmedBy: { kind: "person", id: "jo" },
        }),
        missing: null,
      }),
      expect.objectContaining({
        quote: QUOTE_TEAM,
        state: "unknown",
        answeredBy: null,
        missing: expect.objectContaining({ key: "team_size" }),
      }),
    ]);
    expect(packet.missing.map((m) => m.key)).toEqual(["team_size"]);
    expect(packet.evidence[0]?.sourceUrl).toBe("https://app.example.test/");
  });

  it("asks one question for every program that needs the same answer", () => {
    const overview = fundingOverview(
      [program("one", [teamRule]), program("two", [teamRule, placeRule])],
      input({ place: "buffalo-city" }),
    );
    expect(overview.missing).toEqual([
      expect.objectContaining({ key: "team_size", programs: ["one", "two"] }),
    ]);
  });

  it("puts what's open first, and says when someone already applied", () => {
    const submissions = [
      {
        programId: "two",
        at: "2026-12-08T13:00:00.000Z",
        holderId: "jo",
        receiptUrl: null,
      },
    ];
    const facts = { place: "niagara", teamSize: 3 } as const;
    const overview = fundingOverview(
      [program("one", [placeRule]), program("two", [teamRule])],
      input(facts, {}, submissions),
    );
    expect(overview.programs.map((p) => [p.id, p.fit, p.submitted])).toEqual([
      ["two", "open", true],
      ["one", "not-for-you", false],
    ]);
    const again = fundingPacket(
      program("two", [teamRule]),
      input(facts, {}, submissions),
    );
    expect(again.next).toMatch(/already sent this on 2026-12-08/u);
    const noted = program("noted", [
      teamRule,
      { kind: "note", line: "Not for retail.", quote: QUOTE_PLACE },
    ]);
    const check = fundingPacket(noted, input(facts));
    expect(check.fit).toBe("check");
    expect(check.missing).toEqual([]);
    expect(check.next).toContain(QUOTE_PLACE);
    expect(check.next).toMatch(/before (?:you draft|drafting)/iu);
    expect(
      fundingOverview([noted, program("met", [teamRule])], input(facts))
        .programs,
    ).toMatchObject([
      { id: "met", fit: "open", checkFirst: [] },
      { id: "noted", fit: "check", checkFirst: ["Not for retail."] },
    ]);
    const ruledOut = fundingPacket(program("one", [placeRule]), input(facts));
    expect(ruledOut.next).toMatch(/don't draft/u);
  });
});
