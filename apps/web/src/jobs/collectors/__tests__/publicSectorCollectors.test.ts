import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { descriptionMarkdown } from "../../description";
import { sourceFieldFacts } from "../../facts";
import { normalizeJobPosting } from "../../normalize";
import { isStampedPostingDate } from "../icims";
import {
  collectRecruitFrontJobsResult,
  recruitFrontBoardRows,
} from "../recruitfront";
import {
  collectStateJobsNyJobsResult,
  stateAgencyName,
  stateJobsCity,
  stateJobsPay,
} from "../statejobsny";
import type { CollectorFetcher } from "@/lib/http/collectionTypes";

import {
  recruitFrontBoard,
  recruitFrontPostingPage,
  stateJobsMechanicPage,
  stateJobsPhysicianPage,
  stateJobsVacancyTable,
} from "./publicSectorFixtures";

function textResponse(body: string, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name: string) =>
        name.toLowerCase() === "content-length"
          ? String(new TextEncoder().encode(body).byteLength)
          : null,
    },
    text: async () => body,
  };
}

const WNY_COUNTIES = [
  "Erie",
  "Niagara",
  "Chautauqua",
  "Cattaraugus",
  "Allegany",
  "Wyoming",
  "Genesee",
  "Orleans",
];

describe("StateJobsNY collector", () => {
  const config = {
    sourceId: "statejobsny-wny",
    organization: "New York State civil-service employers — Region 5",
    sector: "public_service" as const,
    sourceTier: "official-public" as const,
    regions: ["5"],
    counties: WNY_COUNTIES,
  };

  it("reads the region table, keeps WNY counties, and reads each vacancy", async () => {
    const calls: string[] = [];
    const fetcher: CollectorFetcher = async (url) => {
      calls.push(url);
      if (url.includes("vacancyTable.cfm")) {
        return textResponse(stateJobsVacancyTable);
      }
      if (url.endsWith("id=227586")) {
        return textResponse(stateJobsMechanicPage);
      }
      if (url.endsWith("id=216588")) {
        return textResponse(stateJobsPhysicianPage);
      }
      return textResponse("not found", 404);
    };

    const result = await collectStateJobsNyJobsResult(config, { fetcher });

    // The Monroe County row is never fetched.
    expect(calls).toEqual([
      "https://statejobs.ny.gov/public/vacancyTable.cfm?searchResults=Yes&region5=5",
      "https://statejobs.ny.gov/public/vacancyDetailsView.cfm?id=227586",
      "https://statejobs.ny.gov/public/vacancyDetailsView.cfm?id=216588",
    ]);
    expect(result.status).toBe("complete");
    expect(result.evidence).toEqual({ sourceTotal: 2, outOfScopeCount: 1 });
    expect(result.jobs).toHaveLength(2);

    const [mechanic, physician] = result.jobs;
    expect(mechanic).toMatchObject({
      externalId: "227586",
      title:
        "Service and Repair Mechanic (Motor Equipment) Allegany State Park",
      employer: "NYS Office of Parks, Recreation & Historic Preservation",
      url: "https://statejobs.ny.gov/public/vacancyDetailsView.cfm?id=227586",
      applicationUrl:
        "https://statejobs.ny.gov/public/vacancyDetailsView.cfm?id=227586",
      location: {
        address: "Allegany State Park, 2373 ASP Route 1",
        city: "Salamanca",
        region: "NY",
        postalCode: "14779",
        country: "US",
      },
      pay: {
        original: "From $52694 to $64321 Annually",
        min: 52694,
        max: 64321,
        period: "annual",
        provenance: "disclosed",
      },
      employmentType: "full_time",
      opportunityKind: "civil_service_job",
      postedAt: "2026-10-23",
      deadline: "2026-11-01",
    });
    expect(mechanic?.description).toContain("<h3>Duties</h3>");
    expect(mechanic?.description).toContain(
      "<li>Jurisdictional class: Non-competitive Class</li>",
    );
    // "Telecommuting allowed? No" is the agency stating the work is on
    // site; it reaches the posting text and becomes a quote-backed fact.
    expect(mechanic?.description).toContain(
      "<li>Telecommuting allowed?: No</li>",
    );
    expect(
      sourceFieldFacts(normalizeJobPosting(mechanic ?? {}), descriptionMarkdown)
        .workMode,
    ).toEqual({
      value: "onsite",
      quote: "Telecommuting allowed?: No",
      origin: "description",
    });
    // The contact tab is never published.
    expect(mechanic?.description).not.toContain("Jane Example");
    expect(mechanic?.description).not.toContain("example.gov");

    // City "TBD" falls back to the county; a temporary per-diem appointment
    // reads as temporary.
    expect(physician).toMatchObject({
      employer: "NYS Department of Corrections and Community Supervision",
      location: "Wyoming County, NY",
      employmentType: "temporary",
      pay: { min: 33.8, max: 33.8, period: "hourly" },
    });
  });

  it("publishes stated pay as structured pay and normalizes WNY places", () => {
    const posting = normalizeJobPosting({
      sourceId: "statejobsny-wny",
      externalId: "1",
      title: "Mechanic",
      employer: "NYS Office of Parks",
      location: { city: "Salamanca", region: "NY", postalCode: "14779" },
      pay: stateJobsPay("From $52694 to $64321 Annually"),
    });
    expect(posting.location).toMatchObject({ city: "Salamanca", region: "NY" });
    expect(posting.compensation).toMatchObject({
      min: 52694,
      max: 64321,
      period: "year",
    });
  });

  it("reads the town from free-typed City fields", () => {
    expect(stateJobsCity("BUFFALO")).toBe("Buffalo");
    expect(stateJobsCity("WEST SENECA")).toBe("West Seneca");
    expect(stateJobsCity("Hamburg, NY 14075")).toBe("Hamburg");
    expect(stateJobsCity("TBD")).toBeNull();
    expect(stateJobsCity("Batavia")).toBe("Batavia");
  });

  it("reads daily rates as structured pay", () => {
    expect(stateJobsPay("From $224.53 to $224.53 Daily")).toMatchObject({
      min: 224.53,
      max: 224.53,
      period: "daily",
    });
  });

  it("keeps salary text it cannot read as words only", () => {
    expect(stateJobsPay("Varies by experience")).toBeNull();
    expect(stateJobsPay("$1,234 Biweekly")).toEqual({
      original: "$1,234 Biweekly",
    });
  });

  it("names agencies as people say them", () => {
    expect(stateAgencyName("Mental Health, Office of")).toBe(
      "NYS Office of Mental Health",
    );
    expect(stateAgencyName("Attorney General, Office of the")).toBe(
      "NYS Office of the Attorney General",
    );
    expect(stateAgencyName("Education Department, State")).toBe(
      "NYS Education Department",
    );
    expect(
      stateAgencyName("Health, Department of - Veterans Home at Batavia"),
    ).toBe("NYS Department of Health - Veterans Home at Batavia");
    expect(stateAgencyName("Thruway Authority")).toBe("NYS Thruway Authority");
    expect(
      stateAgencyName("People With Developmental Disabilities, Office for"),
    ).toBe("NYS Office for People With Developmental Disabilities");
    expect(stateAgencyName("Empire State Development, NYS")).toBe(
      "Empire State Development",
    );
    expect(stateAgencyName("NYS Gaming Commission")).toBe(
      "NYS Gaming Commission",
    );
    expect(stateAgencyName("University at Buffalo")).toBe(
      "University at Buffalo",
    );
  });

  it("fails the source when the table is missing", async () => {
    const fetcher: CollectorFetcher = async () =>
      textResponse("<html><body>Service unavailable</body></html>");
    const result = await collectStateJobsNyJobsResult(config, { fetcher });
    expect(result.status).toBe("failed");
    expect(result.jobs).toEqual([]);
  });
});

describe("RecruitFront board collector", () => {
  const config = {
    sourceId: "recruitfront-wny",
    organization: "Western New York school districts (RecruitFront)",
    sector: "education" as const,
    sourceTier: "official-public" as const,
    boardUrl: "https://e1boces.recruitfront.com",
    tenants: ["ktufsd", "gvboces"],
  };

  const pages = new Map([
    [
      "https://ktufsd.recruitfront.com/JobPosting?JID=92075",
      recruitFrontPostingPage({
        tenant: "ktufsd",
        jid: "92075",
        district: "Kenmore Tonawanda UFSD",
        title: "Cook FT - Kenmore West High School",
        city: "Buffalo",
        zip: "14223",
      }),
    ],
    [
      "https://gvboces.recruitfront.com/JobPosting?JID=92074",
      recruitFrontPostingPage({
        tenant: "gvboces",
        jid: "92074",
        district: "Genesee Valley BOCES",
        title: "Teacher Aide",
        city: "Geneseo",
        zip: "14454",
      }),
    ],
    [
      "https://gvboces.recruitfront.com/JobPosting?JID=92070",
      recruitFrontPostingPage({
        tenant: "gvboces",
        jid: "92070",
        district: "Genesee Valley BOCES",
        title: "School Bus Driver",
        city: "Batavia",
        zip: "14020",
        baseSalary: {
          "@type": "MonetaryAmount",
          currency: "USD",
          value: {
            "@type": "QuantitativeValue",
            value: 21.5,
            unitText: "HOUR",
          },
        },
      }),
    ],
  ]);

  it("keeps configured WNY districts and drops postings placed outside WNY", async () => {
    const calls: string[] = [];
    const fetcher: CollectorFetcher = async (url) => {
      calls.push(url);
      if (url === "https://e1boces.recruitfront.com/JobBoard") {
        return textResponse(recruitFrontBoard);
      }
      const page = pages.get(url);
      return page ? textResponse(page) : textResponse("not found", 404);
    };

    const result = await collectRecruitFrontJobsResult(config, { fetcher });

    // Shenendehowa (not configured) is never fetched.
    expect(calls).toEqual([
      "https://e1boces.recruitfront.com/JobBoard",
      "https://ktufsd.recruitfront.com/JobPosting?JID=92075",
      "https://gvboces.recruitfront.com/JobPosting?JID=92074",
      "https://gvboces.recruitfront.com/JobPosting?JID=92070",
    ]);
    expect(result.status).toBe("complete");
    // One unconfigured district row plus the Geneseo (Livingston County) posting.
    expect(result.evidence).toEqual({ sourceTotal: 3, outOfScopeCount: 2 });
    expect(result.jobs.map((job) => job.title)).toEqual([
      "Cook FT - Kenmore West High School",
      "School Bus Driver",
    ]);
    expect(result.jobs[0]).toMatchObject({
      externalId: "92075",
      employer: "Kenmore Tonawanda UFSD",
      url: "https://ktufsd.recruitfront.com/JobPosting?JID=92075",
      applicationUrl: "https://ktufsd.recruitfront.com/JobPosting?JID=92075",
      location: { city: "Buffalo", region: "NY", postalCode: "14223" },
      // No JSON-LD salary: the board's pay scale, in the district's words.
      pay: "Starting $16.50/hr-commensurate with experience",
      deadline: "2026-11-05T00:00:00-05:00",
    });
    // JSON-LD salary wins over the board's "NYS Minimum Wage".
    expect(result.jobs[1]?.pay).toMatchObject({ amount: 21.5 });
  });

  it("marks the scan partial when a posting page fails", async () => {
    const fetcher: CollectorFetcher = async (url) =>
      url.endsWith("/JobBoard")
        ? textResponse(recruitFrontBoard)
        : textResponse("server error", 500);
    const result = await collectRecruitFrontJobsResult(config, {
      fetcher,
      retries: 0,
    });
    expect(result.status).toBe("failed");
    expect(result.detailFailures).toHaveLength(3);
  });

  it("fails the listing when the board has no posting table", async () => {
    const fetcher: CollectorFetcher = async () =>
      textResponse("<html><body>maintenance</body></html>");
    const result = await collectRecruitFrontJobsResult(config, {
      fetcher,
      retries: 0,
    });
    expect(result.jobs).toEqual([]);
    expect(result.failures[0]?.kind).toBe("listing");
  });

  it("records a posting page without JSON-LD and stops at maxJobs", async () => {
    const fetcher: CollectorFetcher = async (url) => {
      if (url.endsWith("/JobBoard")) {
        return textResponse(recruitFrontBoard);
      }
      return url.endsWith("JID=92075")
        ? textResponse("<html><body>No structured data</body></html>")
        : textResponse(pages.get(url) ?? "not found");
    };
    const result = await collectRecruitFrontJobsResult(
      { ...config, maxJobs: 1 },
      { fetcher, retries: 0 },
    );
    expect(result.detailFailures.map((failure) => failure.externalId)).toEqual([
      "92075",
    ]);
    expect(result.jobs).toHaveLength(1);
    expect(result.failures.map((failure) => failure.code)).toContain(
      "truncated",
    );
  });
});

describe("RecruitFront board rows", () => {
  it("skips rows without a posting link and keeps one row per posting", () => {
    const row = (cells: string) => `<tr>${cells}</tr>`;
    const rows = recruitFrontBoardRows(`
      <table id="MainContent_g"><tbody>
        ${row("<td>Kenmore Tonawanda UFSD</td><td>Cook</td><td>1</td><td>$15</td>")}
        ${row('<td>Kenmore</td><td><a href="https://ktufsd.recruitfront.com/JobPosting.aspx?JID=1">Cook</a></td>')}
        ${row('<td>Kenmore</td><td><a href="https://KTUFSD.recruitfront.com/JobPosting.aspx?JID=2"> Aide </a></td><td>2</td><td> </td>')}
      </tbody></table>`);
    expect(rows).toEqual([
      {
        tenant: "ktufsd",
        externalId: "2",
        url: "https://ktufsd.recruitfront.com/JobPosting?JID=2",
        district: "Kenmore",
        title: "Aide",
        payScale: null,
      },
    ]);
  });
});

describe("iCIMS stamped posting dates", () => {
  const readAt = new Date("2026-10-23T21:11:30.000Z");

  it("drops a datePosted that is the read time minus whole years", () => {
    expect(isStampedPostingDate("2024-10-23T21:11:28.968Z", readAt)).toBe(true);
  });

  it("keeps real posting dates", () => {
    expect(isStampedPostingDate("2026-09-24T04:00:00.000Z", readAt)).toBe(
      false,
    );
    expect(isStampedPostingDate("2025-03-02T04:00:00.000Z", readAt)).toBe(
      false,
    );
    expect(isStampedPostingDate(null, readAt)).toBe(false);
  });
});
