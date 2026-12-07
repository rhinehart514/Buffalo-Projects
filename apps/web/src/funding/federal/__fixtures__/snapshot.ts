import type { FundingSnapshot } from "../contracts";

/** A small snapshot shaped like a real read, for tests only. */
export const FIXTURE_FUNDING_SNAPSHOT: FundingSnapshot = {
  checkedAt: "2026-12-06T12:00:00.000Z",
  window: { from: "2024-10-01", to: "2026-12-06" },
  sources: [
    {
      id: "usaspending",
      name: "USAspending.gov",
      url: "https://www.usaspending.gov/search",
      ok: true,
      problem: null,
    },
    {
      id: "grantsGov",
      name: "Grants.gov",
      url: "https://www.grants.gov/search-grants",
      ok: true,
      problem: null,
    },
  ],
  calls: [
    {
      id: "100",
      number: "DE-FOA-0000001",
      title: "Fixture SBIR Phase I battery materials",
      agency: "Department of Energy",
      status: "posted",
      openDate: "2026-11-01",
      closeDate: "2027-01-15",
      assistanceListings: ["81.049"],
      url: "https://www.grants.gov/search-results-detail/100",
      wny: {
        programs: [
          {
            code: "81.049",
            name: "Office of Science Financial Assistance Program",
            amountUsd: 2_000_000,
          },
        ],
        smallBusinessUsd: 1_349_999,
        anyRecipientUsd: 2_000_000,
      },
    },
    {
      id: "101",
      number: "PAR-00-001",
      title: "Fixture health research",
      agency: "National Institutes of Health",
      status: "forecasted",
      openDate: null,
      closeDate: null,
      assistanceListings: ["93.855"],
      url: "https://www.grants.gov/search-results-detail/101",
      wny: {
        programs: [
          {
            code: "93.855",
            name: "Allergy and Infectious Diseases Research",
            amountUsd: 2_249_201,
          },
        ],
        smallBusinessUsd: 0,
        anyRecipientUsd: 2_249_201,
      },
    },
    {
      id: "102",
      number: "OLD-1",
      title: "Fixture call whose deadline passed",
      agency: "Department of Energy",
      status: "posted",
      openDate: "2026-01-01",
      closeDate: "2026-02-01",
      assistanceListings: ["81.049"],
      url: "https://www.grants.gov/search-results-detail/102",
      wny: { programs: [], smallBusinessUsd: 0, anyRecipientUsd: 0 },
    },
    {
      id: "103",
      number: "USDA-1",
      title: "Fixture rural program",
      agency: "Department of Agriculture",
      status: "posted",
      openDate: "2026-11-01",
      closeDate: "2027-03-01",
      assistanceListings: ["10.999"],
      url: "https://www.grants.gov/search-results-detail/103",
      wny: { programs: [], smallBusinessUsd: 0, anyRecipientUsd: 0 },
    },
  ],
  grantPrograms: [
    {
      code: "93.855",
      name: "Allergy and Infectious Diseases Research",
      amountUsd: 2_249_201,
    },
    {
      code: "81.049",
      name: "Office of Science Financial Assistance Program",
      amountUsd: 2_000_000,
    },
  ],
  smallBusinessGrantPrograms: [
    {
      code: "81.049",
      name: "Office of Science Financial Assistance Program",
      amountUsd: 1_349_999,
    },
  ],
  buyers: [
    {
      code: "DOD",
      name: "Department of Defense",
      amountUsd: 316_989_223.68,
      sourceUrl: "https://www.usaspending.gov/agency/department-of-defense",
      openSolicitationsUrl: null,
    },
  ],
  industries: [
    {
      code: "541519",
      name: "Other Computer Related Services",
      amountUsd: 44_382_505.32,
      sourceUrl: "https://www.usaspending.gov/search",
      openSolicitationsUrl:
        "https://sam.gov/search/?index=opp&sfm%5BserviceClassificationWrapper%5D%5Bnaics%5D%5B0%5D%5Bkey%5D=541519",
    },
    {
      code: "236220",
      name: "Commercial and Institutional Building Construction",
      amountUsd: 74_785_406.48,
      sourceUrl: "https://www.usaspending.gov/search",
      openSolicitationsUrl:
        "https://sam.gov/search/?index=opp&sfm%5BserviceClassificationWrapper%5D%5Bnaics%5D%5B0%5D%5Bkey%5D=236220",
    },
  ],
  awards: [
    {
      id: "FIXTURE-C-1",
      kind: "contract",
      recipient: "FIXTURE SOFTWARE LLC",
      city: "Buffalo",
      county: "Erie",
      agency: "Department of Defense",
      subAgency: "Defense Logistics Agency",
      description: "COMPUTER RELATED SERVICES",
      amountUsd: 500_000,
      startDate: "2025-11-01",
      program: { code: "541519", name: "Other Computer Related Services" },
      url: "https://www.usaspending.gov/award/CONT_AWD_FIXTURE",
    },
  ],
};
