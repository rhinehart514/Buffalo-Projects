import { describe, expect, it } from "vitest";

import { getOpenFunding, listOpenFunding } from "./catalog";
import type { FundingRule } from "./contracts";
import type { FUNDING_AGES } from "./fit";
import {
  type FundingAnswers,
  FUNDING_PLACES,
  fundingFit,
  sortFundingByFit,
} from "./fit";

const TODAY = "2026-12-24";
const quote = "the organizer's own words, copied";
const inErie: FundingRule = {
  kind: "place",
  places: ["erie"],
  line: "Only for Erie County.",
  quote,
};
const note: FundingRule = {
  kind: "note",
  line: "Loans may not be used for retail.",
  quote,
};
const operating: FundingRule = {
  kind: "operating",
  line: "Already in business.",
  quote,
};

const programs = listOpenFunding(TODAY);
const fitOf = (id: string, answers: FundingAnswers) => {
  const program = getOpenFunding(id, TODAY);
  if (!program) {
    throw new Error(`${id} left the catalog`);
  }
  return fundingFit(program, answers);
};

describe("what a program's stated rules say of a company", () => {
  it("never says a program is met when its page states something we can't decide", () => {
    const fit = fundingFit({ rules: [inErie, note] }, { place: "erie" });
    expect(fit.state).toBe("check");
    expect(fit.notes).toEqual([{ line: note.line, quote }]);
    expect(fundingFit({ rules: [inErie] }, { place: "erie" }).state).toBe(
      "open",
    );
  });

  it("asks for a look at the page when it states no rule we can decide", () => {
    expect(fundingFit({ rules: [] }, {}).state).toBe("check");
    expect(fundingFit({ rules: [note] }, { place: "erie" }).state).toBe(
      "check",
    );
  });

  it("lets a failed rule win, then an unanswered one, over a look at the page", () => {
    const rules = [inErie, operating, note];
    expect(fundingFit({ rules }, { place: "niagara" }).state).toBe(
      "not-for-you",
    );
    expect(fundingFit({ rules }, { place: "erie" }).state).toBe("unknown");
    expect(fundingFit({ rules }, { place: "erie", age: "4y-plus" }).state).toBe(
      "check",
    );
  });

  it("lists what is met first, then what to look at, then what to answer", () => {
    const order = sortFundingByFit(
      [
        { id: "out", rules: [{ ...inErie, places: ["niagara"] as const }] },
        { id: "ask", rules: [operating] },
        { id: "look", rules: [note] },
        { id: "met", rules: [inErie] },
      ].map((each) => ({ ...each, rules: each.rules as FundingRule[] })),
      { place: "erie" },
    ).map(({ program }) => program.id);
    expect(order).toEqual(["met", "look", "ask", "out"]);
  });

  it("rules a company that hasn't started out of a program for ones already operating", () => {
    const age = (value: (typeof FUNDING_AGES)[number]) =>
      fundingFit({ rules: [operating] }, { age: value }).state;
    expect(age("not-started")).toBe("not-for-you");
    expect(age("under-6m")).toBe("open");
    expect(fundingFit({ rules: [operating] }, {}).state).toBe("unknown");
  });
});

describe("the catalog's own programs", () => {
  it("meets nothing for a project that has said nothing", () => {
    expect(
      programs.filter((program) => fundingFit(program, {}).state === "open"),
    ).toEqual([]);
  });

  it("sends a Buffalo shop to the Capital Project Loan Fund's own page about retail", () => {
    const fit = fitOf("nys-capital-project-loan-fund", {
      place: "buffalo-city",
      sector: "retail-services",
    });
    expect(fit.state).toBe("check");
    expect(fit.notes.map((each) => each.quote).join(" ")).toMatch(
      /may not be used for: Retail facilities/u,
    );
  });

  it("rules an idea out of the programs whose pages ask for a running business", () => {
    const idea = { place: "buffalo-city", age: "not-started" } as const;
    expect(
      fitOf("reach-east-marketing-accelerator-spring-2027", idea).state,
    ).toBe("not-for-you");
    expect(fitOf("ecida-rdc-business-expansion-loans", idea).state).toBe(
      "not-for-you",
    );
  });

  it("never tells a City of Buffalo company it meets the county's microenterprise rules", () => {
    expect(
      fitOf("erie-county-microenterprise-loan-grant", {
        place: "buffalo-city",
        team: "up-to-5",
      }).state,
    ).toBe("check");
  });

  it("only calls a program met when every one of its rules was decided, from anywhere", () => {
    for (const place of FUNDING_PLACES) {
      for (const program of programs) {
        const fit = fundingFit(program, {
          place,
          age: "under-4y",
          team: "up-to-5",
          raised: "none",
          sector: "software",
          mwbeCertified: true,
        });
        if (fit.state === "open") {
          expect(program.rules.some((rule) => rule.kind === "note")).toBe(
            false,
          );
          expect(program.rules.length).toBeGreaterThan(0);
        }
      }
    }
  });
});
