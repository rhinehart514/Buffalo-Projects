import { describe, expect, it, vi } from "vitest";

import {
  EVENT_SOURCE_RECORDS,
  EVENTS_SOURCE_GENERATED_AT,
} from "@/events/bundledEvents";
import { normalizeEventRecord } from "@/events/pipeline";
import {
  publicJobFixture,
  publicSnapshotFixture,
  PUBLIC_JOBS_READ_AT,
} from "@/jobs/__fixtures__/publicJobs";
import { getPublicJobs } from "@/jobs/read";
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

describe("page after page of the same jobs", () => {
  /** A job that counts how often its employer is read, once per index build. */
  function countedJobs() {
    let reads = 0;
    const job = publicJobFixture();
    const { employer } = job;
    Object.defineProperty(job, "employer", {
      enumerable: true,
      get: () => {
        reads += 1;
        return employer;
      },
    });
    const snapshot = publicSnapshotFixture([job]);
    const events: [] = [];
    return {
      readers: {
        listJobs: () => getPublicJobs(PUBLIC_JOBS_READ_AT, snapshot),
        listEvents: () => events,
      },
      readsDuring: (work: () => void) => {
        const before = reads;
        work();
        return reads - before;
      },
    };
  }

  it("looks an Organization up without building the lookup again", () => {
    const { readers, readsDuring } = countedJobs();
    const find = createDerivedPublicOrganizationLookup({ readers });
    expect(
      readsDuring(() => {
        for (let page = 0; page < 20; page += 1) {
          expect(createDerivedPublicOrganizationLookup({ readers })).toBe(find);
        }
      }),
    ).toBe(0);
    const organization = find(derivePublicOrganizations({ readers })[0]!.id)!;
    expect(Object.isFrozen(organization)).toBe(true);
    expect(Object.isFrozen(organization.aliases)).toBe(true);
  });

  it("indexes the jobs again only when an identity is merged or unmerged", () => {
    const { readers, readsDuring } = countedJobs();
    const observed = derivePublicOrganizations({ readers })[0]!;
    const target = { ...observed, id: "organization:somewhere-else" };
    /** A new list each time, as the store returns it. */
    const jobsWhen = (state: "active" | "reversed") => {
      const result = projectPublicOrganization(target, {
        readers,
        resolutions: [
          {
            schemaVersion: 1,
            id: "resolution-1",
            fromIdentityId: observed.id,
            organizationId: target.id,
            state,
            reason: "Same employer",
            evidence: [
              {
                sourceId: "fixture-employer",
                observedAt: "2026-10-01T00:00:00.000Z",
                note: "Same careers page",
              },
            ],
            reviewerId: "reviewer",
            reviewedAt: "2026-10-01T00:00:00.000Z",
            reversedAt: null,
          },
        ],
      });
      return result.ok ? result.value.jobs.length : null;
    };
    expect(jobsWhen("reversed")).toBe(0);
    const merging = readsDuring(() => expect(jobsWhen("active")).toBe(1));
    const nextPage = readsDuring(() => expect(jobsWhen("active")).toBe(1));
    expect(merging - nextPage).toBe(1);
    expect(jobsWhen("reversed")).toBe(0);
  });
});
