import { describe, expect, it } from "vitest";

import { countFunding, listOpenFunding } from "./catalog";
import type { FundingProgram } from "./contracts";
import {
  formatDollars,
  fundingAmount,
  fundingDaysLeft,
  fundingEligibilityQuotes,
  fundingPlace,
  fundingTown,
  fundingWhenCounted,
  fundingWho,
  organizerShortName,
} from "./display";

function program(overrides: Partial<FundingProgram> = {}): FundingProgram {
  return {
    id: "test-program",
    name: "Test Program",
    organizer: { name: "Test Org", url: "https://test.example.org/" },
    kind: "accelerator",
    summary: "A test program.",
    sourceUrl: "https://test.example.org/apply",
    applyUrl: null,
    status: "deadline",
    deadline: "2027-01-11",
    opensAt: null,
    facts: [
      {
        field: "award",
        text: "$100K at program start and a chance at $1 million later.",
        quote: "$100K at program start, and a chance at $1 million",
      },
      {
        field: "eligibility",
        text: "Two people full-time.",
        quote: "You must have a team of at least two members.",
      },
      {
        field: "location",
        text: "Cohort members are expected in Rochester, NY one week a month.",
        quote: "meetings in Rochester, NY one week per month",
      },
    ],
    rules: [
      {
        kind: "note",
        line: "One week a month in Rochester.",
        quote: "meetings in Rochester, NY one week per month",
      },
    ],
    checkedAt: "2026-12-07",
    ...overrides,
  };
}

function award(text: string): FundingProgram {
  return program({ facts: [{ field: "award", text, quote: text }] });
}

describe("funding display", () => {
  it("says who can apply from eligibility facts alone", () => {
    expect(fundingWho(program())).toBe("Two people full-time.");
    expect(fundingWho(program({ facts: [] }))).toBeNull();
  });

  it("counts whole days to the program's own deadline", () => {
    expect(fundingDaysLeft(program(), "2026-12-10")).toBe(32);
    expect(fundingDaysLeft(program(), "2027-01-11")).toBe(0);
    expect(fundingDaysLeft(program(), "2027-01-12")).toBeNull();
    expect(
      fundingDaysLeft(
        program({ status: "rolling", deadline: null }),
        "2026-12-10",
      ),
    ).toBeNull();
  });

  it("states only the amount the award fact says, with its own limit word", () => {
    expect(fundingAmount(program())).toBe("$100,000");
    expect(fundingAmount(award("Grants of up to $25,000 per business."))).toBe(
      "Up to $25,000",
    );
    expect(
      fundingAmount(award("Individual grants will not exceed $70,000.")),
    ).toBe("Up to $70,000");
    expect(fundingAmount(award("Term loans of $100,000 or less."))).toBe(
      "Up to $100,000",
    );
    expect(
      fundingAmount(award("Loan limit typically $75,000, 5-year maturity.")),
    ).toBe("Typically $75,000");
    expect(
      fundingAmount(award("Microloans of $500 to $25,000, and more.")),
    ).toBe("$500–$25,000");
    expect(
      fundingAmount(
        award("Includes financial resources; no amount is stated."),
      ),
    ).toBeNull();
    expect(
      fundingAmount(program({ facts: program().facts.slice(1) })),
    ).toBeNull();
  });

  it("says money one way: whole dollars, then millions and billions in words", () => {
    expect(formatDollars(20_000)).toBe("$20,000");
    expect(formatDollars(287_500)).toBe("$287,500");
    expect(formatDollars(1_000_000)).toBe("$1 million");
    expect(formatDollars(311_300_000)).toBe("$311.3 million");
    expect(formatDollars(1_200_000_000)).toBe("$1.2 billion");
    expect(
      fundingAmount(award("Typically $75,000 to $200,000 per project.")),
    ).toBe("Typically $75,000–$200,000");
    expect(fundingAmount(award("Loans up to $1M for equipment."))).toBe(
      "Up to $1 million",
    );
  });

  it("names an organizer without its aside", () => {
    expect(
      organizerShortName(
        "Reach East (The Exchange at Beverly Gray and The Foundry)",
      ),
    ).toBe("Reach East");
    expect(organizerShortName("Launch NY")).toBe("Launch NY");
  });

  it("counts the open list one way: open, closing soon, opening later", () => {
    const programs = [
      program(),
      program({ id: "far", deadline: "2027-03-01" }),
      program({ id: "r", status: "rolling", deadline: null }),
      program({
        id: "u",
        status: "upcoming",
        deadline: null,
        opensAt: "2027-01-11",
      }),
      program({ id: "gone", deadline: "2026-12-01" }),
    ];
    const counts = countFunding("2026-12-15", programs);
    expect(counts).toEqual({
      open: 3,
      closing: 1,
      closingDays: 40,
      rolling: 1,
      upcoming: ["2027-01-11"],
    });
    // Open and opening later, read side by side, are the "All" chip's count.
    expect(listOpenFunding("2026-12-15", programs)).toHaveLength(
      counts.open + counts.upcoming.length,
    );
  });

  it("counts a deadline in days in the list, and says the rest in words", () => {
    const due = program();
    expect(fundingWhenCounted(due, "2026-12-15")).toBe("27 days");
    expect(fundingWhenCounted(due, "2027-01-10")).toBe("1 day");
    expect(fundingWhenCounted(due, "2027-01-11")).toBe("Today");
    expect(
      fundingWhenCounted(
        program({ status: "rolling", deadline: null }),
        "2026-12-15",
      ),
    ).toBe("Rolling");
  });

  it("finds a town only where the location fact puts the program", () => {
    expect(fundingTown(program())).toEqual({
      name: "Rochester",
      slug: "rochester",
    });
    expect(fundingPlace(program())).toBe("Rochester");
    const excluded = program({
      facts: [
        {
          field: "location",
          text: "Towns in Niagara County; Niagara Falls and Lockport are not eligible.",
          quote: "the Cities of Niagara Falls and Lockport are not eligible",
        },
      ],
      rules: [
        {
          kind: "place",
          places: ["niagara"],
          line: "Only in Niagara County.",
          quote: "the Cities of Niagara Falls and Lockport are not eligible",
        },
      ],
    });
    expect(fundingTown(excluded)).toBeNull();
    expect(fundingPlace(excluded)).toBe("Niagara County");
    expect(
      fundingPlace(program({ facts: program().facts.slice(0, 2), rules: [] })),
    ).toBeNull();
  });

  it("quotes who it's for in the program's own words, once each", () => {
    expect(fundingEligibilityQuotes(program())).toEqual([
      "You must have a team of at least two members.",
      "meetings in Rochester, NY one week per month",
    ]);
  });
});
