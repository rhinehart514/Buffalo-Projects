import "@/lib/http/testRobots";

import {
  canonicalTitle,
  duplicateClusteringKey,
  normalizeCompensation,
  normalizeJobPosting,
  normalizeLocation,
  postingText,
  stableJobId,
  statedDeadline,
  trimOrNull,
} from "../normalize";
import {
  COLLECTOR_PAY_PROVENANCE,
  type PayProvenanceAdapter,
} from "../collectorAdapters";
import { canonicalEmployer } from "../employerIdentity";

describe("job normalization", () => {
  it("trims optional strings and creates a stable source/external ID", () => {
    expect(trimOrNull("  Buffalo  ")).toBe("Buffalo");
    expect(trimOrNull("   ")).toBeNull();
    expect(stableJobId("  SUNY Buffalo  ", " Position/123 ")).toBe(
      "suny-buffalo:position-123",
    );
    expect(stableJobId("source", null)).toBeNull();
  });

  it("normalizes location text without creating coordinates", () => {
    expect(normalizeLocation("Hybrid - Buffalo, NY 14202")).toMatchObject({
      city: "Buffalo",
      region: "NY",
      postalCode: "14202",
      workMode: "hybrid",
      latitude: null,
      longitude: null,
    });

    expect(normalizeLocation("Buffalo, NY, USA")).toMatchObject({
      address: null,
      city: "Buffalo",
      region: "NY",
      country: "US",
    });

    expect(normalizeLocation("Lancaster, NY, US, 14086")).toMatchObject({
      city: "Lancaster",
      region: "NY",
      postalCode: "14086",
      country: "US",
    });

    expect(normalizeLocation("Remote")).toMatchObject({
      city: null,
      region: null,
      workMode: "remote",
      latitude: null,
      longitude: null,
    });

    expect(normalizeLocation("Remote (New York, NY)")).toMatchObject({
      city: "New York",
      region: "NY",
      workMode: "remote",
      latitude: null,
      longitude: null,
    });
  });

  it("uses the Wave 5 kinds and source taxonomy for apprenticeships and civil service", () => {
    const apprenticeship = normalizeJobPosting({
      source: {
        sourceId: "nysdol-apprenticeships",
        organization: "New York State Department of Labor",
        sourceUrl: "https://dol.ny.gov/apprenticeship",
        sourceTier: "official-program",
        sector: "training_apprenticeship",
      },
      externalId: "ironworkers-local-6",
      title: "Ironworkers Local 6 apprentice recruitment",
      opportunityKind: "apprenticeship",
      location: "Buffalo, NY",
    });
    const civilService = normalizeJobPosting({
      source: {
        sourceId: "erie-county",
        organization: "Erie County",
        sourceUrl: "https://www3.erie.gov/employment",
        sourceTier: "official-public",
        sector: "public_service",
      },
      externalId: "exam-101",
      title: "Civil Service Examination",
      opportunityKind: "civil_service_exam",
      location: "Remote (New York, NY)",
    });
    const civilServiceJob = normalizeJobPosting({
      source: {
        sourceId: "city-of-buffalo",
        organization: "City of Buffalo",
        sourceUrl: "https://www.buffalony.gov/jobs",
        sourceTier: "official-public",
        sector: "public_service",
      },
      externalId: "job-2026-1",
      title: "Public Works Laborer",
      opportunityKind: "civil_service_job",
      location: "Buffalo, NY",
    });

    expect(apprenticeship.opportunityKind).toBe("apprenticeship");
    expect(apprenticeship.source.sourceTier).toBe("official-program");
    expect(apprenticeship.sector).toBe("training_apprenticeship");
    expect(civilService.opportunityKind).toBe("civil_service_exam");
    expect(civilService.source.sourceTier).toBe("official-public");
    expect(civilServiceJob.opportunityKind).toBe("civil_service_job");
    expect(civilService.location).toMatchObject({
      city: "New York",
      region: "NY",
      workMode: "remote",
    });
  });

  it("preserves pay text and marks annualized intervals as estimated", () => {
    expect(normalizeCompensation("$20 - $25/hour", "disclosed")).toMatchObject({
      original: "$20 - $25/hour",
      currency: "USD",
      min: 20,
      max: 25,
      period: "hour",
      provenance: "disclosed",
      annualMin: 41600,
      annualMax: 52000,
      annualization: "estimated",
    });

    expect(
      normalizeCompensation({
        original: "Internal estimate",
        min: 50000,
        max: 60000,
        period: "year",
        currency: "USD",
        provenance: "estimated",
      }),
    ).toMatchObject({
      min: 50000,
      max: 60000,
      annualMin: 50000,
      annualMax: 60000,
      provenance: "estimated",
      annualization: "estimated",
    });
  });

  it("marks Audacy's anticipated starting range as estimated", () => {
    expect(
      normalizeCompensation(
        "$16.00/hour anticipated New York-based starting range",
        "disclosed",
      ),
    ).toMatchObject({
      original: "$16.00/hour anticipated New York-based starting range",
      min: 16,
      max: 16,
      period: "hour",
      provenance: "estimated",
      annualMin: 33280,
      annualMax: 33280,
      annualization: "estimated",
    });
  });

  it("keeps an explicit employer-disclosed range as disclosed", () => {
    expect(
      normalizeCompensation(
        "Employer-disclosed salary range: $80,000 - $95,000 annually",
        "disclosed",
      ),
    ).toMatchObject({
      original: "Employer-disclosed salary range: $80,000 - $95,000 annually",
      min: 80000,
      max: 95000,
      period: "year",
      provenance: "disclosed",
      annualMin: 80000,
      annualMax: 95000,
      annualization: "disclosed",
    });
  });

  it("marks each collector's pay field as employer-disclosed", () => {
    // One case per shape a collector hands normalize, using live wording.
    const cases: [
      PayProvenanceAdapter,
      Parameters<typeof normalizeCompensation>[0],
    ][] = [
      // Infor Landmark salary field (Catholic Health, Kaleida Health)
      ["infor-landmark-jobs", "18.73 - 24.61 USD per hour"],
      // RecruitFront pay scale (school districts)
      ["recruitfront-board", "$18.92/hour"],
      // West Herr's labeled base wage on the employer's posting page
      ["wordpress-rest", "Base Wage: $66,405.80- $76,400/yr."],
      // Workday, Greenhouse, Lever salary fields
      ["workday-cxs", "$80,000 - $95,000 per year"],
      ["greenhouse-board-api", "$80,000 - $95,000 per year"],
      ["lever-postings-api", "$80,000 - $95,000 per year"],
      // StateJobsNY and JSON-LD baseSalary records
      [
        "statejobsny-vacancy-table",
        { min: 86031, max: 108921, period: "year", currency: "USD" },
      ],
      ["jsonld", { min: 86031, max: 108921, period: "year", currency: "USD" }],
      // Consider (43North) range flagged isOriginal=true
      [
        "consider",
        {
          min: 160000,
          max: 205000,
          period: "year",
          currency: "USD",
          provenance: "disclosed",
        },
      ],
    ];
    for (const [label, input] of cases) {
      expect(
        normalizeCompensation(input, COLLECTOR_PAY_PROVENANCE[label])
          ?.provenance,
        label,
      ).toBe("disclosed");
    }
  });

  it("never publishes unattributed pay as numbers", () => {
    expect(
      normalizeCompensation({
        min: 160000,
        max: 205000,
        period: "year",
        currency: "USD",
        provenance: "unknown",
      }),
    ).toBeNull();
    expect(
      normalizeCompensation({
        original: "$70,000 - $82,000 annual",
        min: 70000,
        max: 82000,
        period: "year",
        provenance: "unknown",
      }),
    ).toMatchObject({
      original: "$70,000 - $82,000 annual",
      min: null,
      max: null,
      provenance: "unknown",
      annualMin: null,
      annualMax: null,
      annualization: "not_available",
    });
  });

  it("rounds annualized pay to cents", () => {
    expect(normalizeCompensation("$18.92/hour", "disclosed")).toMatchObject({
      annualMin: 39353.6,
      annualMax: 39353.6,
    });
    expect(
      normalizeCompensation("24.61 USD per hour", "disclosed"),
    ).toMatchObject({
      annualMin: 51188.8,
    });
    expect(normalizeCompensation("$21.333/hour", "disclosed")?.annualMin).toBe(
      44372.64,
    );
  });

  it("reads the pay strings the 2026-10-26 audit found misparsed", () => {
    const read = (text: string) => {
      const pay = normalizeCompensation(text, "disclosed");
      return pay && pick(pay);
    };
    const pick = ({
      min,
      max,
      period,
      currency,
    }: NonNullable<ReturnType<typeof normalizeCompensation>>) => ({
      min,
      max,
      period,
      currency,
    });
    // Erie 1 BOCES substitute: the shift length is not the period.
    expect(read("$140 - $230 per 6 hr day")).toEqual({
      min: 140,
      max: 230,
      period: "day",
      currency: "USD",
    });
    // A word after the amount is never a currency.
    expect(read("$21.50 per hour")).toEqual({
      min: 21.5,
      max: 21.5,
      period: "hour",
      currency: "USD",
    });
    expect(read("$180/ day")).toMatchObject({ period: "day", currency: "USD" });
    expect(read("Certified $135 daily and Non-Certified $125 daily")).toEqual({
      min: 125,
      max: 135,
      period: "day",
      currency: "USD",
    });
    // Le Roy head bus driver: "$50-55,000" is 50,000–55,000 a year.
    expect(read("$50-55,000")).toEqual({
      min: 50_000,
      max: 55_000,
      period: "year",
      currency: "USD",
    });
    // Cleveland Hill nurse: two bands span lowest to highest, hourly.
    expect(read("LPN: $19.95-$23; RN: $25.52-$28")).toEqual({
      min: 19.95,
      max: 28,
      period: "hour",
      currency: "USD",
    });
    expect(read("$47,368 - $53,944")).toMatchObject({ period: "year" });
    expect(read("$42,426. - $54,014. prorated")).toEqual({
      min: 42_426,
      max: 54_014,
      period: "year",
      currency: "USD",
    });
  });

  it("publishes no numbers without a period and an ISO currency", () => {
    // Neither hourly nor yearly scale: a period is not guessed.
    expect(normalizeCompensation("$140 - $230")).toMatchObject({
      original: "$140 - $230",
      min: null,
      max: null,
    });
    // No currency anywhere: the words stay, the numbers do not.
    expect(normalizeCompensation("49 - 73 per hour")).toMatchObject({
      min: null,
      max: null,
      currency: null,
    });
    expect(
      normalizeCompensation({
        min: 20,
        max: 25,
        period: "hour",
        currency: "PER",
      }),
    ).toBeNull();
  });

  it("canonicalizes title/employer and clusters copies deterministically", () => {
    expect(canonicalTitle("  Assistant Professor, Biology! ")).toBe(
      "assistant professor biology",
    );
    expect(canonicalEmployer("Érie Community College & Foundation")).toBe(
      "erie community college and foundation",
    );

    const first = duplicateClusteringKey({
      title: "Assistant Professor, Biology",
      employer: "Érie Community College",
      location: "Buffalo, NY 14202",
    });
    const second = duplicateClusteringKey({
      title: " assistant professor biology ",
      employer: "Erie Community College",
      location: { city: "Buffalo", region: "NY", postalCode: "14202" },
    });
    expect(first).toBe(second);
  });

  it("keeps unknown values explicit in a normalized posting", () => {
    const posting = normalizeJobPosting({
      source: "mystery-source",
      externalId: "42",
      title: "  Program Coordinator ",
      employer: "  Example Nonprofit ",
      location: { city: "Buffalo", region: "NY" },
    });

    expect(posting.id).toBe("mystery-source:42");
    expect(posting.title).toBe("Program Coordinator");
    expect(posting.employer).toBe("Example Nonprofit");
    expect(posting.compensation).toBeNull();
    expect(posting.opportunityKind).toBe("unknown");
    expect(posting.workMode).toBe("unknown");
    expect(posting.image.reviewState).toBe("unknown");
    expect(posting.location.latitude).toBeNull();
  });

  it("reads the place out of the location formats sources publish", () => {
    const cases: [string, Record<string, string | null>][] = [
      [
        "95 Franklin Street, Buffalo NY 14202",
        {
          address: "95 Franklin Street",
          city: "Buffalo",
          region: "NY",
          postalCode: "14202",
        },
      ],
      [
        "3359 Broadway, Cheektowaga",
        { address: "3359 Broadway", city: "Cheektowaga", region: null },
      ],
      ["Buffalo, New York", { city: "Buffalo", region: "NY" }],
      [
        "Buffalo, NY, USA; Carmel, IN, USA",
        { city: "Buffalo", region: "NY", country: "US" },
      ],
      [
        "Hybrid - Austin, Texas; Hybrid - Buffalo, New York",
        { city: "Buffalo", region: "NY" },
      ],
      [
        "United States-New York-Buffalo",
        { city: "Buffalo", region: "NY", country: "US" },
      ],
      [
        "Williamsville, NY (Independent Health)",
        { city: "Williamsville", region: "NY" },
      ],
      ["10000 Wehrle Clarence, NY", { city: "Clarence", postalCode: null }],
      ["Alden Plant Alden, NY", { city: "Alden", region: "NY" }],
      ["North Campus - Williamsville", { city: "Williamsville", region: null }],
      ["Pakistan - Remote", { city: null, country: "PK" }],
      ["Cell & Virus Bldg. (C&V)", { city: null, region: null }],
    ];
    for (const [text, expected] of cases) {
      expect(normalizeLocation(text), text).toMatchObject(expected);
    }
  });

  it("drops a board's promotional title prefix", () => {
    expect(
      normalizeJobPosting({
        sourceId: "test-source",
        title: "Apply Now! Store Associate",
      }).title,
    ).toBe("Store Associate");
  });

  it.each([
    ["Internship - Supply Chain Logistics Associate", "internship"],
    ["Intern, Electrical Engineering", "internship"],
    ["Summer Engineering Interns", "internship"],
    ["Internal Audit Manager", "job"],
    ["International Sales Lead", "job"],
    ["Internship Program Coordinator", "job"],
  ])("reads the opportunity kind a title names (%s)", (title, kind) => {
    expect(
      normalizeJobPosting({
        sourceId: "test-source",
        title,
        opportunityKind: "job",
      }).opportunityKind,
    ).toBe(kind);
  });

  it("keeps a source's specific kind over the title", () => {
    expect(
      normalizeJobPosting({
        sourceId: "test-source",
        title: "Electrical Apprentice (Intern Track)",
        opportunityKind: "apprenticeship",
      }).opportunityKind,
    ).toBe("apprenticeship");
  });

  it("decodes HTML entities a hiring system leaves in a title, even twice", () => {
    // isolved's JobPosting JSON on btpm.isolvedhire.com/jobs/1919636.html.
    const posting = normalizeJobPosting({
      sourceId: "btpm",
      externalId: "1919636",
      title: "Marketing &amp; Communications Coordinator",
    });
    expect(posting.title).toBe("Marketing & Communications Coordinator");
    expect(postingText("Marketing &amp;amp; Communications")).toBe(
      "Marketing & Communications",
    );
    expect(postingText("Women&#39;s Hockey Coach")).toBe(
      "Women's Hockey Coach",
    );
  });

  it("drops a hiring-system deadline more than a year after posting", () => {
    // isolved's default validThrough on btpm.isolvedhire.com/jobs/1917832.html,
    // a date the posting text never states.
    const placeholder = normalizeJobPosting({
      sourceId: "btpm",
      externalId: "1917832",
      title: "Events Manager",
      postedAt: "2026-12-07",
      deadline: "2031-12-15",
    });
    expect(placeholder.deadline).toBeNull();
    expect(statedDeadline("2027-01-15", "2026-12-07")).toBe("2027-01-15");
    expect(statedDeadline("2027-12-07", "2026-12-07")).toBe("2027-12-07");
    // Without a posted date there is nothing to judge it against.
    expect(statedDeadline("2031-12-15", null)).toBe("2031-12-15");
  });
});
