// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  adoptOrganizationRecord,
  loadOrganizationRecord,
  organizationEventRecord,
  organizationJobRecord,
  readOrganizationRecord,
  resetOrganizationRecordForTests,
} from "./organizationRecord";

import {
  currentEventRecords,
  findClosedEventRecord,
  resetEventRecordsForTests,
} from "@/events/liveRecords";
import { resetOrganizationEventRecordForTests } from "@/events/organizationRecord";
import {
  PUBLIC_JOBS_READ_AT,
  publicJobFixture,
  publicSnapshotFixture,
} from "@/jobs/__fixtures__/publicJobs";
import {
  currentJobsSnapshot,
  findClosedJob,
  resetOrganizationJobRecordForTests,
} from "@/jobs/organizationRecord";
import { jobSlug } from "@/jobs/publicPresentation";
import * as publicReadCache from "@/lib/publicReadCache";
import { createOrganizationAdjustments } from "@/organizations/adjustments";
import { createOrganizationOfferings } from "@/organizations/offerings";
import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "@/organizations/testFixtures";
import { organizationIdentity } from "@/publicData/identity";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const NOW = new Date("2026-11-10T15:00:00.000Z");
const employerName = "Fixture Employer";
const employer = organizationRecordFixture({
  id: organizationIdentity(employerName).id,
  slug: "fixture-employer",
  displayName: employerName,
  aliases: ["Fixture Co"],
});
const steward = {
  uid: "person:steward",
  email: "steward@fixture.example",
  emailVerified: true,
  isAdmin: false,
};

interface OfferingOverrides {
  id?: string;
  organizationId?: string;
  title?: string;
  kind?: string;
  state?: string;
  revision?: number;
  deadline?: string | null;
  startsAt?: string;
  venue?: string;
  publishedFields?: object | null;
}

function offering(overrides: OfferingOverrides = {}) {
  return {
    id: "o1",
    organizationId: employer.id,
    title: "Welding Apprentice",
    kind: "job",
    description: "Learn on the floor.",
    audience: "",
    action: "Apply",
    url: "https://fixture.example/apply",
    deadline: null,
    maintainerId: null,
    state: "published",
    revision: 2,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-02T00:00:00.000Z",
    publishedAt: "2026-11-02T00:00:00.000Z",
    publishedFields: null,
    clicks: 0,
    ...overrides,
  };
}

interface SeedDoc {
  path: string;
  data: object;
}

async function seeded(docs: SeedDoc[], organization = employer) {
  const fixture = createFirestoreFixture();
  await fixture.db
    .collection("organizationsV2")
    .doc(organization.id)
    .set(organization);
  await fixture.db
    .collection("organizationsV2")
    .doc(organization.id)
    .collection("grants")
    .doc("grant:steward")
    .set(
      organizationGrantFixture({
        id: "grant:steward",
        organizationId: organization.id,
        subjectId: steward.uid,
        role: "steward",
      }),
    );
  for (const { path, data } of docs) {
    await fixture.db.doc(path).set(data);
  }
  return fixture;
}

const at = (collection: string, id: string) =>
  `organizationsV2/${employer.id}/${collection}/${id}`;

const invalidated = vi.spyOn(publicReadCache, "invalidatePublicReadModel");

/** Every public read entry saved changes asked to be dropped, since the last check. */
function invalidatedParts() {
  return invalidated.mock.calls.flat();
}

beforeEach(() => {
  invalidated.mockClear();
});

afterEach(() => {
  resetOrganizationRecordForTests();
  resetOrganizationJobRecordForTests();
  resetOrganizationEventRecordForTests();
  resetEventRecordsForTests();
});

describe("reading what Organizations say", () => {
  it("returns only published, unexpired job and event Offerings, as the Organization published them", async () => {
    const fixture = await seeded([
      { path: at("offerings", "o1"), data: offering() },
      // Edited after publishing: the public sees what was published.
      {
        path: at("offerings", "o2"),
        data: offering({
          id: "o2",
          title: "Draft title",
          publishedFields: {
            title: "Published title",
            kind: "job",
            description: "As published.",
            audience: "",
            action: "Apply",
            url: "https://fixture.example/apply-2",
            deadline: null,
            maintainerId: null,
            pay: "$20 an hour",
            location: "Buffalo, NY",
            startsAt: null,
            endsAt: null,
            venue: null,
          },
        }),
      },
      {
        path: at("offerings", "o3"),
        data: offering({ id: "o3", state: "draft", publishedFields: null }),
      },
      {
        path: at("offerings", "o4"),
        data: offering({ id: "o4", state: "closed" }),
      },
      {
        path: at("offerings", "o5"),
        data: offering({ id: "o5", deadline: "2026-11-01T00:00:00.000Z" }),
      },
      {
        path: at("offerings", "o6"),
        data: offering({ id: "o6", kind: "program" }),
      },
      {
        path: at("offerings", "o7"),
        data: offering({
          id: "o7",
          kind: "event",
          title: "Demo Day",
          startsAt: "2026-12-10T23:00:00.000Z",
          venue: "Pitch Hall",
        }),
      },
      // Stored under one Organization but claiming another: not trusted.
      {
        path: at("offerings", "o8"),
        data: offering({ id: "o8", organizationId: "organization:other" }),
      },
    ]);
    const read = await readOrganizationRecord(fixture.db, NOW);
    expect(read.offerings.map((entry) => entry.id).sort()).toEqual([
      "o1",
      "o2",
      "o7",
    ]);
    expect(read.offerings.find((entry) => entry.id === "o2")).toMatchObject({
      title: "Published title",
      pay: "$20 an hour",
      location: "Buffalo, NY",
    });
    expect(read.organizations).toEqual([
      {
        id: employer.id,
        name: employerName,
        identityIds: [
          organizationIdentity(employerName).id,
          organizationIdentity("Fixture Co").id,
        ],
      },
    ]);
    expect(read.readAt).toBe(NOW.toISOString());
  });

  it("returns nothing for an Organization that is not public", async () => {
    const hidden = { ...employer, lifecycle: "inactive" as const };
    const fixture = await seeded(
      [{ path: at("offerings", "o1"), data: offering() }],
      hidden,
    );
    const read = await readOrganizationRecord(fixture.db, NOW);
    expect(read.offerings).toEqual([]);
    expect(read.organizations).toEqual([]);
  });

  it("reads Adjustments with the Organization named by where they are stored", async () => {
    const fixture = await seeded([]);
    await createOrganizationAdjustments(fixture.db).save(employer.id, steward, {
      recordType: "jobs.opening",
      recordId: "job-1",
      expectedRevision: 0,
      fields: { closed: true, pay: null, location: null, note: null },
    });
    await fixture.db.doc(at("adjustments", "events.event:event-1")).set({
      organizationId: "organization:other",
      recordType: "events.event",
      recordId: "event-1",
      closed: true,
      pay: null,
      location: null,
      note: null,
      updatedBy: "person:x",
      updatedAt: "2026-11-09T00:00:00.000Z",
      revision: 1,
    });
    const read = await readOrganizationRecord(fixture.db, NOW);
    expect(read.adjustments.map((entry) => entry.recordId)).toEqual(["job-1"]);
  });
});

describe("handing it to the indexes", () => {
  it("gives jobs and events the same Organization's say, and a closed role its page", async () => {
    const source = publicJobFixture();
    const base = publicSnapshotFixture([source]);
    const fixture = await seeded([
      { path: at("offerings", "o1"), data: offering() },
      {
        path: at("offerings", "o7"),
        data: offering({
          id: "o7",
          kind: "event",
          title: "Demo Day",
          startsAt: "2026-12-10T23:00:00.000Z",
        }),
      },
    ]);
    await createOrganizationAdjustments(fixture.db).save(employer.id, steward, {
      recordType: "jobs.opening",
      recordId: source.id ?? "",
      expectedRevision: 0,
      fields: { closed: true, pay: null, location: null, note: "Filled" },
    });
    const read = await readOrganizationRecord(fixture.db, PUBLIC_JOBS_READ_AT);
    expect(organizationJobRecord(read).postings).toHaveLength(1);
    expect(organizationEventRecord(read).postings).toHaveLength(1);
    expect(organizationEventRecord(read).adjustments).toEqual([]);

    adoptOrganizationRecord(read);
    const jobs = currentJobsSnapshot(base).jobs;
    expect(jobs.map((job) => job.title)).toEqual(["Welding Apprentice"]);
    expect(findClosedJob(jobSlug(source), base)?.organizationName).toBe(
      employerName,
    );
    expect(currentEventRecords().records.map((entry) => entry.name)).toContain(
      "Demo Day",
    );
    expect(findClosedEventRecord("none")).toBeNull();
  });

  it("does nothing a second time for a read it already took", async () => {
    const fixture = await seeded([
      { path: at("offerings", "o1"), data: offering() },
    ]);
    const read = await readOrganizationRecord(fixture.db, PUBLIC_JOBS_READ_AT);
    const base = publicSnapshotFixture([publicJobFixture()]);
    adoptOrganizationRecord(read);
    const first = currentJobsSnapshot(base);
    adoptOrganizationRecord({ ...read });
    expect(currentJobsSnapshot(base)).toBe(first);
  });

  it("without Firestore, both indexes read exactly their sources", async () => {
    const base = publicSnapshotFixture([publicJobFixture()]);
    await loadOrganizationRecord();
    expect(currentJobsSnapshot(base)).toBe(base);
    expect(currentEventRecords().version).toBe("bundled");
  });
});

describe("saving invalidates what the indexes read", () => {
  it("an Adjustment save invalidates the entry jobs and events read", async () => {
    const fixture = await seeded([]);
    await createOrganizationAdjustments(fixture.db).save(employer.id, steward, {
      recordType: "events.event",
      recordId: "event-1",
      expectedRevision: 0,
      fields: { closed: true, pay: null, location: null, note: null },
    });
    expect(invalidatedParts()).toContain("organizationRecord");
  });

  it("publishing and closing an Offering invalidate it too", async () => {
    const fixture = await seeded([
      {
        path: at("offerings", "o1"),
        data: offering({ state: "draft", publishedFields: null, revision: 1 }),
      },
    ]);
    const offerings = createOrganizationOfferings(fixture.db);
    await offerings.mutate(employer.id, steward, {
      action: "publish",
      id: "o1",
      expectedRevision: 1,
    });
    expect(invalidatedParts()).toContain("organizationRecord");
    invalidated.mockClear();
    await offerings.mutate(employer.id, steward, {
      action: "close",
      id: "o1",
      expectedRevision: 2,
    });
    expect(invalidatedParts()).toContain("organizationRecord");
  });

  it("an event Offering cannot be published without a start", async () => {
    const fixture = await seeded([
      {
        path: at("offerings", "o7"),
        data: offering({
          id: "o7",
          kind: "event",
          state: "draft",
          publishedFields: null,
          revision: 1,
        }),
      },
    ]);
    await expect(
      createOrganizationOfferings(fixture.db).mutate(employer.id, steward, {
        action: "publish",
        id: "o7",
        expectedRevision: 1,
      }),
    ).rejects.toThrow(/needs a start time/);
  });
});
