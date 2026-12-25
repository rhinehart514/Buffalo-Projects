import { describe, it, expect } from "vitest";

import { createFirestoreFixture } from "@/test/firestoreFixture";
import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "@/organizationRecord/testFixtures";
import { createOrganizationOfferings } from "./offerings";

const owner = { uid: "owner", email: "owner@example.org", emailVerified: true };
const colleague = {
  uid: "colleague",
  email: "colleague@example.org",
  emailVerified: true,
};
const id = "organization:test";
function setup() {
  const fixture = createFirestoreFixture();
  fixture.seed(
    `organizationsV2/${id}`,
    organizationRecordFixture({
      id,
      revision: 1,
      lifecycle: "active",
      stewardship: "stewarded",
    }),
  );
  fixture.seed(
    `organizationsV2/${id}/grants/owner`,
    organizationGrantFixture({
      id: "owner",
      organizationId: id,
      subjectId: owner.uid,
      role: "owner",
    }),
  );
  return {
    fixture,
    offerings: createOrganizationOfferings(fixture.db),
  };
}
const fields = {
  title: "Workshop",
  kind: "event" as const,
  description: "Build a chair on Saturday.",
  audience: "Adults",
  action: "Register" as const,
  url: "https://example.org/register",
  deadline: null,
  maintainerId: null,
  startsAt: "2026-12-10T18:00:00-05:00",
};

describe("organization offerings", () => {
  it("keeps drafts private, preserves published details during edits, counts referrals, and closes access", async () => {
    const { offerings } = setup();
    const draft = await offerings.mutate(id, owner, {
      action: "save",
      expectedRevision: 0,
      fields,
    });
    expect(await offerings.list(id)).toEqual([]);
    await offerings.mutate(id, owner, {
      action: "publish",
      id: draft.id,
      expectedRevision: 1,
    });
    expect((await offerings.list(id))[0]?.title).toBe("Workshop");
    await offerings.mutate(id, owner, {
      action: "save",
      id: draft.id,
      expectedRevision: 2,
      fields: {
        ...fields,
        title: "Private revision",
        url: "https://example.org/new",
      },
    });
    expect((await offerings.list(id))[0]?.title).toBe("Workshop");
    expect(await offerings.follow(id, draft.id, false)).toBe(fields.url);
    expect(await offerings.follow(id, draft.id, true)).toBe(fields.url);
    expect((await offerings.list(id, owner))[0]?.clicks).toBe(1);
    await offerings.mutate(id, owner, {
      action: "publish",
      id: draft.id,
      expectedRevision: 3,
    });
    expect((await offerings.list(id))[0]?.title).toBe("Private revision");
    await offerings.mutate(id, owner, {
      action: "close",
      id: draft.id,
      expectedRevision: 4,
    });
    expect(await offerings.list(id)).toEqual([]);
    await expect(offerings.follow(id, draft.id, true)).rejects.toMatchObject({
      status: 410,
    });
    const corrected = await offerings.mutate(id, owner, {
      action: "save",
      id: draft.id,
      expectedRevision: 5,
      fields: { ...fields, title: "Corrected after close" },
    });
    expect(corrected.state).toBe("closed");
    expect(await offerings.list(id)).toEqual([]);
    await expect(offerings.follow(id, draft.id, true)).rejects.toMatchObject({
      status: 410,
    });
  });
  it("rejects unrelated users, viewers, expired publication and stale edits", async () => {
    const { offerings, fixture } = setup();
    await expect(offerings.list(id, colleague)).rejects.toMatchObject({
      status: 404,
    });
    fixture.seed(
      `organizationsV2/${id}/grants/viewer`,
      organizationGrantFixture({
        id: "viewer",
        organizationId: id,
        subjectId: colleague.uid,
        role: "viewer",
      }),
    );
    await expect(
      offerings.mutate(id, colleague, {
        action: "save",
        expectedRevision: 0,
        fields,
      }),
    ).rejects.toMatchObject({ status: 404 });
    const draft = await offerings.mutate(id, owner, {
      action: "save",
      expectedRevision: 0,
      fields: { ...fields, deadline: "2020-01-01T00:00:00.000Z" },
    });
    await expect(
      offerings.mutate(id, owner, {
        action: "publish",
        id: draft.id,
        expectedRevision: 1,
      }),
    ).rejects.toMatchObject({ status: 422 });
    await expect(
      offerings.mutate(id, owner, {
        action: "save",
        id: draft.id,
        expectedRevision: 0,
        fields,
      }),
    ).rejects.toMatchObject({ status: 409 });
  });
});
