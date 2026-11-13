import { describe, expect, it } from "vitest";

import { employerCoverage } from "./employerCoverage";

import type { EmployerFilings } from "@/organizations/employerFilings";

const filing = (name: string, activeParticipants: number) => ({
  name,
  city: "Buffalo",
  zip: "14202",
  businessCode: null,
  activeParticipants,
});

const filings: EmployerFilings = {
  source:
    "https://www.dol.gov/agencies/ebsa/about-ebsa/our-activities/public-disclosure/foia/form-5500-datasets",
  planYear: 2024,
  retrievedAt: "2026-11-13T00:00:00.000Z",
  minimumParticipants: 50,
  filings: [
    filing("MOOG, INC.", 7635),
    filing("MANUFACTURERS AND TRADERS TRUST CO.", 22296),
    filing("EXAMPLE FOUNDRY LLC", 300),
    filing("SMALL SHOP INC", 60),
    filing("LARGER SHOP INC", 90),
  ],
};

describe("employer coverage", () => {
  const coverage = employerCoverage(filings, ["Moog", "M&T Bank"]);

  it("counts an employer as read when a Job Source names it", () => {
    expect(coverage.total).toEqual({
      label: "All filed employers",
      employers: 5,
      read: 2,
    });
  });

  it("places each employer in one size band", () => {
    expect(coverage.bands).toEqual([
      { label: "1,000 or more", employers: 2, read: 2 },
      { label: "250 to 999", employers: 1, read: 0 },
      { label: "50 to 249", employers: 2, read: 0 },
    ]);
  });

  it("lists unread employers largest first", () => {
    expect(coverage.unread.map((entry) => entry.name)).toEqual([
      "EXAMPLE FOUNDRY LLC",
      "LARGER SHOP INC",
      "SMALL SHOP INC",
    ]);
  });
});
