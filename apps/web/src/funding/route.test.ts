import { describe, expect, it } from "vitest";

import type { FundingKind, FundingProgram } from "./contracts";
import { fundingRoute, statedAward } from "./route";

const TODAY = "2026-12-14";

function program(
  id: string,
  kind: FundingKind,
  award: string | null,
  rules: FundingProgram["rules"] = [],
  deadline: string | null = null,
): FundingProgram {
  const quote = award ?? "Open to founders in Western New York.";
  return {
    id,
    name: `Program ${id}`,
    organizer: { name: "Test Org", url: "https://test.example.org/" },
    kind,
    summary: "A test program.",
    sourceUrl: "https://test.example.org/apply",
    applyUrl: null,
    status: deadline ? "deadline" : "rolling",
    deadline,
    opensAt: null,
    facts: [
      award
        ? { field: "award", text: award, quote }
        : { field: "eligibility", text: quote, quote },
      ...rules.map((rule) => ({
        field: "eligibility" as const,
        text: rule.line,
        quote: rule.quote,
      })),
    ],
    rules,
    checkedAt: "2026-12-01",
  };
}

const inErie = {
  kind: "place" as const,
  places: ["erie"],
  line: "Only for Erie County.",
  quote: "Businesses located in Erie County",
};

describe("statedAward", () => {
  // Quotes as they stand in the catalog, each organizer's own words.
  it.each([
    [
      "$100K at program start, and a chance to receive $1 million in follow-on funding at the end",
      100_000,
      "$100K",
    ],
    [
      "The RDC offers business expansion loans up to $3,000,000.",
      3_000_000,
      "$3,000,000",
    ],
    ["seeking small amounts of capital ($500-$20,000)", 20_000, "$20,000"],
    [
      "The Program offers early-stage businesses equity investments from $50,000 up to $250,000 with",
      250_000,
      "$250,000",
    ],
    [
      "The loan limit is 40% of eligible project costs with a maximum of $1 million",
      1_000_000,
      "$1 million",
    ],
  ])("reads the most %s states", (quote, amount, said) => {
    const read = statedAward(program("p", "loan", quote));
    expect(read?.amount).toBe(amount);
    expect(read?.said).toBe(said);
    // The number is the page's own: it stands in the quote it came from.
    expect(read?.quote).toContain(said);
  });

  it("says nothing when the page names no amount", () => {
    expect(
      statedAward(
        program(
          "p",
          "loan",
          "A combined bank loan and CPLF loan allows up to 90% financing of a project.",
        ),
      ),
    ).toBeNull();
    expect(statedAward(program("p", "investment", null))).toBeNull();
  });
});

describe("fundingRoute", () => {
  const catalog = [
    program("grant-a", "grant", "Individual grants will not exceed $70,000."),
    program(
      "loan-a",
      "loan",
      "The RDC offers business expansion loans up to $3,000,000.",
    ),
    program("loan-erie", "loan", "Loans up to $100,000", [inErie]),
    program("angels", "investment", null),
    program("soon", "grant", "Awards up to $25,000.", [inErie], "2027-01-11"),
    program("accel", "accelerator", "$100K at program start"),
  ];

  it("adds stated amounts by kind, so a loan ceiling never reads as grant money", () => {
    const route = fundingRoute(
      "money",
      { place: "erie" },
      TODAY,
      ["grant-a", "loan-a", "angels", "accel"].map((id) => ({
        ...catalog.find((each) => each.id === id)!,
        rules: [inErie],
      })),
    );
    expect(route.totals).toEqual([
      { kind: "grants", amount: 70_000, programs: 1 },
      // A program that states no amount counts, adding nothing.
      { kind: "investment", amount: 0, programs: 1 },
      { kind: "loans", amount: 3_000_000, programs: 1 },
    ]);
    expect(route.meets.map((s) => s.id)).not.toContain("accel");
  });

  it("keeps programs to look at in their own list, never in what is met or its money", () => {
    const note = {
      kind: "note" as const,
      line: "Not for retail.",
      quote: "may not be used for retail facilities",
    };
    const route = fundingRoute("money", { place: "erie" }, TODAY, [
      program("noted", "loan", "Loans up to $100,000", [inErie, note], TODAY),
      program("met", "loan", "Loans up to $5,000", [inErie]),
    ]);
    expect(route.meets.map((s) => s.id)).toEqual(["met"]);
    expect(route.open).toEqual([]);
    expect(route.check).toMatchObject([
      { id: "noted", fit: "check", notes: [{ line: "Not for retail." }] },
    ]);
    expect(route.totals).toEqual([
      { kind: "loans", amount: 5_000, programs: 1 },
    ]);
    // Its deadline still counts: a look at the page is worth doing in time.
    expect(route.next?.id).toBe("noted");
  });

  it("names the one answer that decides the most, then re-routes on it", () => {
    const before = fundingRoute("money", {}, TODAY, catalog);
    expect(before.open.map((s) => s.id)).toEqual(["soon", "loan-erie"]);
    expect(before.nextFact).toMatchObject({ key: "place", decides: 2 });
    expect(before.next?.id).toBe("soon");

    const erie = fundingRoute("money", { place: "erie" }, TODAY, catalog);
    expect(erie.meets.map((s) => s.id)).toContain("loan-erie");
    expect(erie.nextFact).toBeNull();
    expect(erie.totals.find((t) => t.kind === "grants")?.amount).toBe(25_000);

    const away = fundingRoute("money", { place: "outside-ny" }, TODAY, catalog);
    expect(away.ruledOut).toBe(2);
  });

  it("keeps programs on their own heading", () => {
    const route = fundingRoute("programs", {}, TODAY, catalog);
    expect(route.check.map((s) => s.id)).toEqual(["accel"]);
    expect(route.catalog).toBe(1);
  });
});
