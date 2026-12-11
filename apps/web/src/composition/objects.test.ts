import { describe, expect, it, vi } from "vitest";

import { getPublicEvents } from "@/events/publicIndex";
import { jobSlug } from "@/jobs/publicPresentation";
import { getPublicJobs } from "@/jobs/read";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { buildOrganizationPublicProjection } from "@/organizations/projections";
import { getPublicOrganizations } from "@/organizations/publicIndex";
import { organizationView } from "@/surfaces/organizations";

import { findComposedEvent, findComposedJob } from "./objects";

describe("object lookups", () => {
  it("finds a published job by slug and labels it for its page", () => {
    const readAt = new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
    vi.useFakeTimers();
    try {
      vi.setSystemTime(readAt);
      const expected = getPublicJobs(readAt)[0]!;
      const composed = findComposedJob(` ${jobSlug(expected)} `);
      expect(composed?.record).toBe(expected);
      expect(composed?.view).toMatchObject({
        kind: "job-object",
        title: expected.title,
        checkedAt: expected.checkedAt,
        sourceId: expected.sourceId,
        detailPath: `/jobs/${jobSlug(expected)}`,
      });
      expect(findComposedJob("   ")).toBeNull();
      expect(findComposedJob("not-a-published-opening")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("finds a published event by id and carries its host and source", () => {
    const expected = getPublicEvents()[0]!;
    const composed = findComposedEvent(expected.id);
    expect(composed?.record).toEqual(expected);
    expect(composed?.view).toMatchObject({
      kind: "event-object",
      name: expected.name,
      host: expected.host,
      dateOrCadence: expected.dateOrCadence,
      detailPath: `/events/${expected.id}`,
      sourceLabel: expected.source.ownerName,
      sourceUrl: expected.source.canonicalUrl,
    });
    expect(findComposedEvent("   ")).toBeNull();
    expect(findComposedEvent("missing-event")).toBeNull();
  });

  it("points an organization with no source or website at its own record", () => {
    const organization = getPublicOrganizations()[0]!;
    const projection = buildOrganizationPublicProjection(organization, {
      generatedAt: "2026-01-01T00:00:00.000Z",
      readers: { listJobs: () => [], listEvents: () => [] },
    });
    const bare = {
      ...projection,
      sources: [],
      organization: { ...projection.organization, canonicalWebsite: null },
    };
    expect(organizationView(bare)).toMatchObject({
      kind: "organization-object",
      id: organization.id,
      slug: organization.slug,
      sourceLabel: "Buffalo Projects public record",
      continuationUrl: `/organizations/${encodeURIComponent(organization.slug)}`,
    });
  });
});
