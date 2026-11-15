// @vitest-environment node
import { describe, expect, it } from "vitest";

import { createOrganizationAdjustments } from "./adjustments";
import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "./testFixtures";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const organization = organizationRecordFixture();
const steward = {
  uid: "person:steward",
  email: "steward@organization.example",
  emailVerified: true,
  isAdmin: false,
};
const stranger = { ...steward, uid: "person:stranger" };

async function seeded() {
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
        subjectId: steward.uid,
        role: "steward",
      }),
    );
  return createOrganizationAdjustments(fixture.db);
}

const closed = { closed: true, pay: null, location: null, note: null };

describe("an Organization's adjustments", () => {
  it("lets a grant holder close a role a source listed, and reads it back", async () => {
    const adjustments = await seeded();
    const saved = await adjustments.save(organization.id, steward, {
      recordType: "jobs.opening",
      recordId: "moog-controls-engineer",
      expectedRevision: 0,
      fields: { ...closed, note: "Filled in November" },
    });
    expect(saved).toMatchObject({
      closed: true,
      note: "Filled in November",
      updatedBy: steward.uid,
      revision: 1,
    });
    expect(await adjustments.list(organization.id)).toHaveLength(1);
    expect(await adjustments.all()).toHaveLength(1);
  });

  it("keeps pay exactly as the employer typed it", async () => {
    const adjustments = await seeded();
    const saved = await adjustments.save(organization.id, steward, {
      recordType: "jobs.opening",
      recordId: "role",
      expectedRevision: 0,
      fields: {
        closed: false,
        pay: "$62,000–$70,000 a year",
        location: null,
        note: null,
      },
    });
    expect(saved?.pay).toBe("$62,000–$70,000 a year");
  });

  it("refuses anyone without a grant, whatever team they're on", async () => {
    const adjustments = await seeded();
    await expect(
      adjustments.save(organization.id, stranger, {
        recordType: "events.event",
        recordId: "event",
        expectedRevision: 0,
        fields: closed,
      }),
    ).rejects.toThrow("Organization unavailable.");
  });

  it("refuses a stale revision, and removes an adjustment that says nothing", async () => {
    const adjustments = await seeded();
    const command = {
      recordType: "events.event" as const,
      recordId: "event",
      expectedRevision: 0,
      fields: closed,
    };
    await adjustments.save(organization.id, steward, command);
    await expect(
      adjustments.save(organization.id, steward, command),
    ).rejects.toThrow("Reload before saving");
    const cleared = await adjustments.save(organization.id, steward, {
      ...command,
      expectedRevision: 1,
      fields: { closed: false, pay: null, location: null, note: null },
    });
    expect(cleared).toBeNull();
    expect(await adjustments.list(organization.id)).toEqual([]);
  });
});
