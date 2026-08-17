import { describe, expect, it } from "vitest";

import {
  buildJobOrganizationCatalog,
  jobOrganizationId,
  type JobOrganizationCatalog,
} from "./jobOrganizations";

import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { normalizeJobPosting } from "@/jobs/normalize";

function job(id: string, employer: string): PublishedJob {
  const normalized = normalizeJobPosting({
    id,
    externalId: id,
    sourceId: "source-1",
    title: `Role ${id}`,
    employer,
    source: {
      sourceId: "source-1",
      organization: employer,
      sourceUrl: "https://example.com/jobs",
      sourceTier: "canonical-employer",
      sector: "professional_services",
    },
    location: "Buffalo, NY",
    applicationUrl: `https://example.com/jobs/${id}`,
    freshness: "current",
  });
  return {
    ...normalized,
    checkedAt: "2026-08-17T12:00:00.000Z",
    evidenceBasis: "checked-at-source",
  };
}

describe("job organization catalog", () => {
  it("keeps stable organizations after their active openings change", () => {
    const first = buildJobOrganizationCatalog(
      null,
      [job("1", "Example Works"), job("2", "Example Works")],
      "2026-08-17T12:00:00.000Z",
    );
    const second = buildJobOrganizationCatalog(
      first,
      [],
      "2026-08-18T12:00:00.000Z",
    );

    expect(first.organizations[0]).toMatchObject({
      id: jobOrganizationId("Example Works"),
      activeOpeningCount: 2,
    });
    expect(second.organizations[0]).toMatchObject({
      id: jobOrganizationId("Example Works"),
      activeOpeningCount: 0,
      firstSeenAt: "2026-08-17T12:00:00.000Z",
      lastSeenAt: "2026-08-17T12:00:00.000Z",
    } satisfies Partial<JobOrganizationCatalog["organizations"][number]>);
  });
});
