import { describe, expect, it, vi } from "vitest";

import {
  EVENT_SOURCE_RECORDS,
  EVENTS_SOURCE_GENERATED_AT,
} from "@/data/buffalo-events";
import { normalizeEventRecord } from "@/events/pipeline";
import {
  createPublicIdentityRegistry,
  organizationIdentity,
} from "@/publicData/identity";
import { projectPublicOrganization } from "./projections";
import {
  createDerivedPublicOrganizationLookup,
  derivePublicOrganizations,
  findDerivedPublicOrganization,
  provisionalOrganizationSlug,
} from "./publicIndex";

describe("library organization identity", () => {
  const events = EVENT_SOURCE_RECORDS.filter(
    (record) => record.host === "Buffalo and Erie County Public Library",
  ).map((record) => normalizeEventRecord(record, EVENTS_SOURCE_GENERATED_AT));
  const readers = { listJobs: () => [], listEvents: () => events };

  it("lists the library once and retains every event and its source", () => {
    expect(events.length).toBeGreaterThan(1);
    const organizations = derivePublicOrganizations({ readers });
    expect(organizations).toHaveLength(1);
    const projection = projectPublicOrganization(organizations[0]!, {
      readers,
    });
    expect(projection.ok).toBe(true);
    if (!projection.ok) {
      throw new Error("Library must be public");
    }
    expect(
      projection.value.events.map((event) => event.recordId).sort(),
    ).toEqual(events.map((event) => event.id).sort());
    expect(new Set(events.map((event) => event.source.id)).size).toBe(
      events.length,
    );
  });

  it("resolves each previous source-scoped listing to the consolidated organization", () => {
    const organization = derivePublicOrganizations({ readers })[0]!;
    for (const event of events) {
      const old = organizationIdentity(
        event.organization.name,
        { sourceId: event.source.id },
        createPublicIdentityRegistry({}),
      );
      const oldSlug = provisionalOrganizationSlug(old.name, old.id, true);
      expect(findDerivedPublicOrganization(oldSlug, { readers })?.id).toBe(
        organization.id,
      );
    }
  });

  it("reuses a snapshot for canonical and legacy lookups without rereading sources", () => {
    const listJobs = vi.fn(() => []);
    const listEvents = vi.fn(() => events);
    const lookup = createDerivedPublicOrganizationLookup({
      readers: { listJobs, listEvents },
    });
    const sourceReadCounts = [
      listJobs.mock.calls.length,
      listEvents.mock.calls.length,
    ];
    const organization = derivePublicOrganizations({ readers })[0]!;
    for (let index = 0; index < 10; index += 1) {
      expect(lookup(organization.id)).toEqual(organization);
      expect(lookup(` ${organization.slug} `)).toEqual(organization);
      expect(lookup("unknown-organization")).toBeNull();
      expect(lookup(" ")).toBeNull();
      for (const event of events) {
        const old = organizationIdentity(
          event.organization.name,
          { sourceId: event.source.id },
          createPublicIdentityRegistry({}),
        );
        expect(lookup(old.id)?.id).toBe(organization.id);
        expect(
          lookup(provisionalOrganizationSlug(old.name, old.id, true))?.id,
        ).toBe(organization.id);
      }
    }
    expect([listJobs.mock.calls.length, listEvents.mock.calls.length]).toEqual(
      sourceReadCounts,
    );
    expect(listJobs).toHaveBeenCalledTimes(1);
  });

  it("keeps lookups independent when source data changes between operations", () => {
    const lookup = createDerivedPublicOrganizationLookup({ readers });
    const emptyLookup = createDerivedPublicOrganizationLookup({
      readers: { listJobs: () => [], listEvents: () => [] },
    });
    const organization = derivePublicOrganizations({ readers })[0]!;
    expect(lookup(organization.id)).toEqual(organization);
    expect(emptyLookup(organization.id)).toBeNull();
  });
});
