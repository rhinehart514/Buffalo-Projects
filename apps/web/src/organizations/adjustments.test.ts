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
  it("lets a grant holder close an event a source listed, and reads it back", async () => {
    const adjustments = await seeded();
    const saved = await adjustments.save(organization.id, steward, {
      recordType: "events.event",
      recordId: "moog-open-house",
      expectedRevision: 0,
      fields: { ...closed, note: "Moved to spring" },
    });
    expect(saved).toMatchObject({
      closed: true,
      note: "Moved to spring",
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

  it("leaves whether a role is open to its answer, never to a correction", async () => {
    const adjustments = await seeded();
    const saved = await adjustments.save(organization.id, steward, {
      recordType: "jobs.opening",
      recordId: "role",
      expectedRevision: 0,
      fields: { ...closed, note: "Hiring two" },
    });
    expect(saved).toMatchObject({ closed: false, note: "Hiring two" });
  });
});

describe("a role's one answer", () => {
  const role = {
    recordId: "moog-controls-engineer",
    label: "Controls Engineer",
  };
  const at = new Date("2026-11-15T15:00:00.000Z");

  it("closes a role answered Filled, signed by the team member", async () => {
    const adjustments = await seeded();
    const [saved] = await adjustments.answer(
      organization.id,
      { kind: "team", subject: steward },
      [{ ...role, answer: "filled" }],
      at,
    );
    expect(saved).toMatchObject({
      closed: true,
      answer: "filled",
      answeredAt: at.toISOString(),
      answeredBy: `team:${steward.uid}`,
      label: "Controls Engineer",
    });
    expect(await adjustments.all()).toHaveLength(1);
  });

  it("keeps a correction when the answer changes, and reopens on Still hiring", async () => {
    const adjustments = await seeded();
    await adjustments.save(organization.id, steward, {
      recordType: "jobs.opening",
      recordId: role.recordId,
      expectedRevision: 0,
      fields: { closed: false, pay: "$40 an hour", location: null, note: null },
    });
    await adjustments.answer(
      organization.id,
      { kind: "team", subject: steward },
      [{ ...role, answer: "filled" }],
      at,
    );
    const [reopened] = await adjustments.answer(
      organization.id,
      { kind: "team", subject: steward },
      [{ ...role, answer: "still_hiring" }],
      new Date("2026-11-16T15:00:00.000Z"),
    );
    expect(reopened).toMatchObject({
      closed: false,
      pay: "$40 an hour",
      answer: "still_hiring",
    });
  });

  it("refuses an answer from anyone without a grant", async () => {
    const adjustments = await seeded();
    await expect(
      adjustments.answer(organization.id, { kind: "team", subject: stranger }, [
        { ...role, answer: "filled" },
      ]),
    ).rejects.toThrow("Organization unavailable.");
    expect(await adjustments.list(organization.id)).toEqual([]);
  });

  it("takes back only what a revoked reply link said", async () => {
    const adjustments = await seeded();
    await adjustments.answer(
      organization.id,
      { kind: "link", linkId: "a".repeat(64) },
      [
        { ...role, answer: "filled" },
        { recordId: "other", label: "Machinist", answer: "still_hiring" },
      ],
      at,
    );
    // The team answers one of them itself afterwards; that answer stays.
    await adjustments.answer(
      organization.id,
      { kind: "team", subject: steward },
      [{ recordId: "other", label: "Machinist", answer: "always_open" }],
      new Date("2026-11-16T15:00:00.000Z"),
    );
    expect(
      await adjustments.withdrawLinkAnswers(organization.id, "a".repeat(64)),
    ).toBe(1);
    const left = await adjustments.list(organization.id);
    expect(left).toHaveLength(1);
    expect(left[0]).toMatchObject({ recordId: "other", answer: "always_open" });
  });
});
