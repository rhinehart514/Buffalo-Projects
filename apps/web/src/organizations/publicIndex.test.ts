import { describe, expect, it, vi } from "vitest";

import {
  EVENT_SOURCE_RECORDS,
  EVENTS_SOURCE_GENERATED_AT,
} from "@/events/bundledEvents";
import { normalizeEventRecord } from "@/events/pipeline";
import { projectPublicOrganization } from "./projections";
import {
  createDerivedPublicOrganizationLookup,
  derivePublicOrganizations,
} from "./publicIndex";

describe("unreviewed hosts across event pages", () => {
  const host = "Buffalo Game Space";
  const events = EVENT_SOURCE_RECORDS.filter(
    (record) => record.host === host,
  ).map((record) => normalizeEventRecord(record, EVENTS_SOURCE_GENERATED_AT));
  const readers = { listJobs: () => [], listEvents: () => events };

  it("lists one organization under the plain slug", () => {
    expect(new Set(events.map((event) => event.source.id)).size).toBe(
      events.length,
    );
    expect(events.length).toBeGreaterThan(1);
    const organizations = derivePublicOrganizations({ readers });
    expect(organizations.map((organization) => organization.slug)).toEqual([
      "buffalo-game-space",
    ]);
    expect(organizations[0]!.identityState).toBe("provisional");
  });
});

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

  it("reuses one snapshot for ID and slug lookups without rereading sources", () => {
    const listJobs = vi.fn(() => []);
    const listEvents = vi.fn(() => events);
    const lookup = createDerivedPublicOrganizationLookup({
      readers: { listJobs, listEvents },
    });
    const organization = derivePublicOrganizations({ readers })[0]!;
    for (let index = 0; index < 10; index += 1) {
      expect(lookup(organization.id)).toEqual(organization);
      expect(lookup(` ${organization.slug} `)).toEqual(organization);
      expect(lookup("unknown-organization")).toBeNull();
      expect(lookup(" ")).toBeNull();
    }
    expect(listJobs).toHaveBeenCalledTimes(1);
    expect(listEvents).toHaveBeenCalledTimes(1);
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
