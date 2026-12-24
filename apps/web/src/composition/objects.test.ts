import { describe, expect, it, vi } from "vitest";

import { jobSlug } from "@/jobs/publicPresentation";
import { getPublicJobs } from "@/jobs/read";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { buildOrganizationPublicProjection } from "@/organizations/projections";
import { getPublicOrganizations } from "@/organizations/publicIndex";
import { organizationReaders } from "@/organizations/publicReaders";
import { organizationView } from "@/surfaces/organizations";

import { findComposedEvent, findComposedJob } from "./objects";
import { BUNDLED_JOBS, bundledEventContext } from "@/test/publishedReads";

describe("object lookups", () => {
  it("finds a published job by slug and labels it for its page", () => {
    const readAt = new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
    vi.useFakeTimers();
    try {
      vi.setSystemTime(readAt);
      const expected = getPublicJobs(readAt, BUNDLED_JOBS)[0]!;
      const composed = findComposedJob(` ${jobSlug(expected)} `, BUNDLED_JOBS);
      expect(composed?.record).toBe(expected);
      expect(composed?.view).toMatchObject({
        kind: "job-object",
        title: expected.title,
        checkedAt: expected.checkedAt,
        sourceId: expected.sourceId,
        detailPath: `/jobs/${jobSlug(expected)}`,
      });
      expect(findComposedJob("   ", BUNDLED_JOBS)).toBeNull();
      expect(
        findComposedJob("not-a-published-opening", BUNDLED_JOBS),
      ).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("finds a published event by id and carries its host and source", () => {
    const context = bundledEventContext();
    const expected = context.events[0]!;
    const composed = findComposedEvent(expected.id, context);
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
    expect(findComposedEvent("   ", context)).toBeNull();
    expect(findComposedEvent("missing-event", context)).toBeNull();
  });

  it("points an organization with no source or website at its own record", () => {
    const organization = getPublicOrganizations({
      readers: organizationReaders(BUNDLED_JOBS, bundledEventContext()),
    })[0]!;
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
