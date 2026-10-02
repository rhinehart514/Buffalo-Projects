import {
  canonicalEmployer,
  canonicalTitle,
  duplicateClusteringKey,
  normalizeCompensation,
  normalizeJobPosting,
  normalizeLocation,
  stableJobId,
  trimOrNull,
} from "../normalize";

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
    expect(normalizeCompensation("$20 - $25/hour")).toMatchObject({
      original: "$20 - $25/hour",
      currency: "USD",
      min: 20,
      max: 25,
      period: "hour",
      provenance: "unknown",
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
});
