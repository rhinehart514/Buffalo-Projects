import { describe, expect, it } from "vitest";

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
});
