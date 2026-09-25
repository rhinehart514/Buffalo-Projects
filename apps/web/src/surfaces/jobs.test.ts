import { describe, expect, it } from "vitest";

import { publishedJob } from "@/jobs/facts";
import { normalizeJobPosting } from "@/jobs/normalize";
import type { PublishedJob } from "@/jobs/publishedSnapshot";

import { projectJobOpening } from "./jobs";

describe("Jobs surface projection", () => {
  it("keeps street addresses and postal codes out of compiled public data", () => {
    const normalized = normalizeJobPosting({
      source: {
        sourceId: "privacy-test",
        organization: "Example Employer",
        sourceUrl: "https://example.com/careers",
        sourceTier: "canonical-employer",
        sector: "manufacturing",
        geography: "Buffalo, NY",
        platform: "Example ATS",
        verifiedAt: "2026-08-31T12:00:00.000Z",
      },
      externalId: "opening-1",
      title: "Machinist",
      employer: "Example Employer",
      url: "https://example.com/jobs/1",
      location: {
        raw: "701 Seneca Street, Buffalo, NY 14210",
        display: "701 Seneca Street, Buffalo, NY 14210",
        address: "701 Seneca Street",
        city: "Buffalo",
        region: "NY",
        postalCode: "14210",
        country: "US",
      },
      opportunityKind: "job",
      sector: "manufacturing",
      sourceTier: "canonical-employer",
      freshness: "current",
    });
    const job: PublishedJob = {
      ...publishedJob(
        normalized,
        "2026-08-31T12:00:00.000Z",
        "checked-at-source",
      ),
      classified: {
        degree: { value: "not_required", confidence: 0.97 },
        workMode: { value: "hybrid", confidence: 0.99 },
        seniority: { value: "unstated", confidence: 0.6 },
        builderFit: null,
      },
    };

    const projection = projectJobOpening(job, {
      status: "granted",
      purpose: "test public projection",
      subject: "test-public-index",
    });
    const serialized = JSON.stringify(projection);

    expect(projection.data?.["location"]).toBe("Buffalo, NY, US");
    expect(serialized).not.toContain("701 Seneca");
    expect(serialized).not.toContain("14210");
  });

  it("authors every fact the public Object page renders", () => {
    const normalized = normalizeJobPosting({
      source: {
        sourceId: "object-test",
        organization: "Example Employer",
        sourceUrl: "https://example.com/careers",
        sourceTier: "canonical-employer",
        sector: "manufacturing",
        geography: "Buffalo, NY",
        platform: "Example ATS",
        verifiedAt: "2026-08-31T12:00:00.000Z",
      },
      externalId: "opening-2",
      title: "Machinist",
      employer: "Example Employer",
      applicationUrl: "https://example.com/jobs/2",
      description: "Build precision parts for a source-owned manufacturer.",
      location: { city: "Buffalo", region: "NY", country: "US" },
      compensation: "$28 per hour",
      employmentType: "full_time",
      workMode: "onsite",
      sector: "manufacturing",
      postedAt: "2026-08-20",
      deadline: "2026-09-20",
      opportunityKind: "job",
      sourceTier: "canonical-employer",
      freshness: "current",
    });
    const job: PublishedJob = {
      ...publishedJob(
        normalized,
        "2026-08-31T12:00:00.000Z",
        "checked-at-source",
      ),
      classified: {
        degree: { value: "not_required", confidence: 0.97 },
        workMode: { value: "hybrid", confidence: 0.99 },
        seniority: { value: "unstated", confidence: 0.6 },
        builderFit: null,
      },
    };

    const projection = projectJobOpening(job, {
      status: "granted",
      purpose: "test public projection",
      subject: "test-public-index",
    });

    expect(projection.data).toMatchObject({
      description: "Build precision parts for a source-owned manufacturer.",
      compensation: "$28 per hour",
      employmentType: "Full Time",
      // The hiring system's field wins over the classification.
      workMode: "Onsite (from the posting)",
      education: "No degree required (classified)",
      seniority: "Not listed",
      sector: "Manufacturing",
      postedAt: "2026-08-20",
      deadline: "2026-09-20",
      checkedAt: "2026-08-31T12:00:00.000Z",
      city: "Buffalo",
      region: "NY",
      country: "US",
      sourceId: "object-test",
    });
  });
});
