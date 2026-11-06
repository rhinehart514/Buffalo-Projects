import { describe, expect, it, vi } from "vitest";

import { getPublicEvents } from "@/events/publicIndex";
import { jobSlug } from "@/jobs/publicPresentation";
import { getPublicJobs } from "@/jobs/read";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { buildOrganizationPublicProjection } from "@/organizations/projections";
import { getPublicOrganizations } from "@/organizations/publicIndex";

import {
  BUFFALO_CAPABILITY_REGISTRY,
  BUFFALO_MODULE_MANIFESTS,
  buffaloCompositionIssues,
  compileOrganizationObject,
  compilePublishedEventObject,
  findComposedEvent,
  findComposedJob,
} from "./runtime";

describe("Buffalo module composition root", () => {
  it("registers every authored capability and renderer exactly once", () => {
    expect(BUFFALO_MODULE_MANIFESTS.map(({ id }) => id)).toEqual([
      "jobs",
      "events",
      "organizations",
      "spaces",
      "cohorts",
    ]);
    expect(
      BUFFALO_CAPABILITY_REGISTRY.listModules().map(({ id }) => id),
    ).toEqual(["jobs", "events", "organizations", "spaces", "cohorts"]);
    expect(BUFFALO_CAPABILITY_REGISTRY.capabilityCount).toBe(19);
    expect(buffaloCompositionIssues()).toEqual([]);
  });

  it("compiles an admitted Organization projection through the Object renderer", () => {
    const organization = getPublicOrganizations()[0];
    expect(organization).toBeDefined();
    if (!organization) {
      throw new Error("Expected a derived public Organization fixture");
    }

    const projection = buildOrganizationPublicProjection(organization, {
      generatedAt: "2026-01-01T00:00:00.000Z",
      readers: { listJobs: () => [], listEvents: () => [] },
    });
    const composed = compileOrganizationObject(projection);

    expect(composed).toMatchObject({
      ok: true,
      surface: {
        surface: "object",
        renderer: { id: "organizations.organization-object-renderer" },
      },
      view: {
        kind: "organization-object",
        id: organization.id,
        slug: organization.slug,
        displayName: organization.displayName,
      },
    });
  });

  it("resolves and compiles the canonical Job Object through one path", () => {
    const readAt = new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
    const expected = getPublicJobs(readAt)[0];
    expect(expected).toBeDefined();
    if (!expected) {
      throw new Error("Expected a published opening fixture");
    }

    vi.useFakeTimers();
    let composed: ReturnType<typeof findComposedJob>;
    try {
      vi.setSystemTime(readAt);
      composed = findComposedJob(jobSlug(expected));
    } finally {
      vi.useRealTimers();
    }
    expect(composed?.record).toBe(expected);
    expect(composed).toMatchObject({
      surface: {
        surface: "object",
        renderer: { id: "jobs.opening-object-renderer" },
      },
      view: {
        kind: "job-object",
        title: expected.title,
        checkedAt: expected.checkedAt,
        sourceId: expected.sourceId,
        detailPath: `/jobs/${jobSlug(expected)}`,
      },
    });
  });

  it("resolves and compiles the canonical Event Object through one path", () => {
    const expected = getPublicEvents()[0];
    expect(expected).toBeDefined();
    if (!expected) {
      throw new Error("Expected a published event fixture");
    }

    const composed = findComposedEvent(expected.id);
    expect(composed?.record).toEqual(expected);
    expect(composed).toMatchObject({
      surface: {
        surface: "object",
        renderer: { id: "events.event-object-renderer" },
        slots: { authority: { kind: "host", label: expected.host } },
      },
      view: { kind: "event-object", name: expected.name, host: expected.host },
    });
    expect(composed?.view).toMatchObject({
      dateOrCadence: expected.dateOrCadence,
      audience: expected.audience,
      type: expected.type,
      status: expected.status,
      checkedAt: expected.checkedAt,
      detailPath: `/events/${expected.id}`,
    });
  });
  it("compiles captured event facts without looking up a newer global version", () => {
    const original = getPublicEvents()[0];
    if (!original) {
      throw new Error("Expected a published event fixture");
    }
    const captured = {
      ...original,
      name: "Captured event name",
      host: "Captured host",
      venue: "Captured venue",
    };
    const composed = compilePublishedEventObject(captured);
    expect(composed).toMatchObject({
      ok: true,
      view: { name: captured.name, host: captured.host, venue: captured.venue },
    });
  });
});
