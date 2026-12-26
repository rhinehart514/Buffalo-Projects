import { describe, expect, it } from "vitest";

import type { EmployerCheck } from "../finder/types";

import { frameTarget } from "./check";
import { deadLetterReason } from "./deadLetters";
import { estimatePayrollEmployers, twoListTotal } from "./estimate";
import { linkEmployers } from "./link";
import { isEmployerPlace, listingSector, type Listing } from "./listing";

const line = (
  list: Listing["list"],
  name: string,
  more: Partial<Listing> = {},
): Listing => ({ list, name, city: "Buffalo", zip: "14202", ...more });

const names = (listings: Listing[]) =>
  linkEmployers(listings).map((employer) => employer.names.length);

describe("linking lists into one record an employer", () => {
  it("joins a legal name, a map name and a license", () => {
    const [employer, ...others] = linkEmployers([
      line("map", "Lakeview Gearworks", {
        site: "https://www.lakeviewgearworks.com/about",
        street: "12 Mill St",
      }),
      line("filings", "LAKEVIEW GEARWORKS, INC.", { people: 80 }),
      line("licenses", "Lakeview Gearworks LLC", { street: "12 Mill Street" }),
    ]);
    expect(others).toEqual([]);
    expect(employer).toMatchObject({
      people: 80,
      lists: { map: 1, filings: 1, licenses: 1 },
      counties: ["Erie"],
    });
  });

  it("reads through spaced and dotted legal forms", () => {
    expect(
      linkEmployers([
        line("map", "Marlowe Finch", { site: "https://marlowefinch.example/" }),
        line("filings", "MARLOWE FINCH, P. C."),
        line("loans", "Marlowe Finch N.A."),
      ]),
    ).toHaveLength(1);
  });

  it("keeps two employers with different websites apart at one door", () => {
    expect(
      linkEmployers([
        line("map", "Harbor Bakery", {
          site: "https://harborbakery.example/",
          street: "5 Pier Rd",
        }),
        line("map", "Harbor Dental", {
          site: "https://harbordental.example/",
          street: "5 Pier Rd",
        }),
      ]),
    ).toHaveLength(2);
  });

  it("does not take a shared host for an employer's own site", () => {
    expect(
      names([
        line("map", "Quillfeather Books", {
          site: "https://www.facebook.com/quillfeather",
        }),
        line("map", "Thistledown Yarns", {
          site: "https://www.facebook.com/thistledown",
        }),
      ]),
    ).toHaveLength(2);
  });

  it("leaves out places and machines that hire no one", () => {
    expect(isEmployerPlace("Coinstar", ["shopping"])).toBe(false);
    expect(isEmployerPlace("Mill Park", ["park"])).toBe(false);
    expect(isEmployerPlace("Mill Bakery", ["food_and_drink"])).toBe(true);
    expect(
      listingSector(line("map", "x", { kind: "health_care/dental_clinic" })),
    ).toBe("healthcare");
  });

  it("visits an employer's front door, not its store finder", () => {
    const [chain] = linkEmployers([
      line("map", "Zephyrine", { site: "https://locations.zephyrine.com/ny" }),
    ]);
    expect(frameTarget(chain!).website).toBe("https://www.zephyrine.com/");
  });
});

describe("how many employers the lists miss", () => {
  it("is Chapman's two-list estimate", () => {
    // 10 marked, 20 caught, 5 of them marked: (11 x 21) / 6 - 1.
    expect(twoListTotal(10, 20, 5)).toBe(38);
  });

  it("says nothing when no employer is on both lists", () => {
    expect(
      estimatePayrollEmployers(
        linkEmployers([
          line("filings", "Alderwick Tool"),
          line("loans", "Brambleton Farms"),
        ]),
      ),
    ).toBeNull();
  });

  it("never holds more than it estimates", () => {
    const estimate = estimatePayrollEmployers(
      linkEmployers(
        ["Alderwick", "Brambleton", "Carrowmore", "Dunmarrow"].flatMap(
          (name, index) => [
            line("loans", `${name} Works`),
            ...(index < 2 ? [line("filings", `${name} Works`)] : []),
          ],
        ),
      ),
    )!;
    expect(estimate).toMatchObject({ onLoans: 4, onFilings: 2, onBoth: 2 });
    expect(estimate.listed).toBeLessThanOrEqual(estimate.estimated);
  });
});

describe("the reason an employer is unread", () => {
  const check = (
    status: EmployerCheck["status"],
    system: string | null = null,
  ): EmployerCheck => ({
    name: "Acme",
    city: "Buffalo",
    businessCode: null,
    checkedAt: "2026-12-25T00:00:00.000Z",
    website: null,
    careersUrl: null,
    system,
    boards: [],
    status,
    registeredAs: null,
    candidate: null,
    openings: [],
    notes: [],
  });
  const gate = {
    outcome: "pass" as const,
    reasons: [],
    collected: 3,
    wnyPostings: 3,
  };

  it.each([
    [check("no-adapter", "paycom"), "vendor-forbids"],
    [check("no-adapter", "gusto"), "bot-check"],
    [check("no-adapter", "indeed"), "posts-elsewhere"],
    [check("no-adapter", "taleo"), "no-reader"],
    [check("robots-blocked", "ukg"), "vendor-forbids"],
    [check("robots-blocked"), "site-refuses"],
    [check("no-careers-page"), "never-posts"],
    [check("no-openings-listed"), "page-lists-none"],
    [check("site-unreachable"), "site-down"],
    [undefined, "not-visited"],
  ])("names one (%#)", (visit, reason) => {
    expect(deadLetterReason(visit, true)).toBe(reason);
  });

  it("follows a candidate through its check", () => {
    const found = check("candidate", "adp");
    expect(deadLetterReason(found, true)).toBe("not-registered");
    expect(deadLetterReason(found, true, gate)).toBe("waiting-for-approval");
    expect(
      deadLetterReason(found, true, {
        ...gate,
        outcome: "fail",
        wnyPostings: 0,
      }),
    ).toBe("none-here");
    expect(
      deadLetterReason(found, true, {
        ...gate,
        outcome: "fail",
        reasons: ["The site's robots.txt could not be read."],
      }),
    ).toBe("not-registered");
    expect(deadLetterReason(found, true, { ...gate, outcome: "fail" })).toBe(
      "failed-check",
    );
    expect(deadLetterReason(undefined, false)).toBe("no-website");
  });
});
