import { describe, expect, it } from "vitest";

import {
  employerFilingEvidence,
  filedOrganizationName,
  type EmployerFilings,
} from "./employerFilings";
import { deriveOrganizationsFromEvidence } from "./identityEvidence";

import { organizationIdentity } from "@/publicData/identity";

const filings: EmployerFilings = {
  source:
    "https://www.dol.gov/agencies/ebsa/about-ebsa/our-activities/public-disclosure/foia/form-5500-datasets",
  planYear: 2024,
  retrievedAt: "2026-11-13T00:00:00.000Z",
  minimumParticipants: 50,
  filings: [
    {
      name: "MOOG, INC.",
      city: "East Aurora",
      zip: "14052",
      businessCode: "334500",
      activeParticipants: 7635,
    },
    {
      name: "GRAHAM CORPORATION",
      city: "Batavia",
      zip: "14020",
      businessCode: null,
      activeParticipants: 420,
    },
  ],
};

describe("employer filings", () => {
  it("drops trailing legal forms from a filed name", () => {
    expect(filedOrganizationName("MOOG, INC.")).toBe("MOOG");
    expect(filedOrganizationName("Example Holdings Co., Inc.")).toBe(
      "Example Holdings",
    );
    expect(filedOrganizationName("Inc.")).toBe("Inc.");
  });

  it("resolves a filed employer to the Organization its openings name", () => {
    const [moog] = employerFilingEvidence(filings);

    expect(moog?.id).toBe(organizationIdentity("Moog").id);
  });

  it("derives one unclaimed Organization per filed employer", () => {
    const organizations = deriveOrganizationsFromEvidence(
      employerFilingEvidence(filings),
    );

    expect(
      organizations.map((organization) => organization.displayName),
    ).toEqual(["GRAHAM", "MOOG"]);
    expect(organizations.every((o) => o.stewardship === "unclaimed")).toBe(
      true,
    );
  });
});
