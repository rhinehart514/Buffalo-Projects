import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import * as emailTransport from "@/services/emailTransport";

const transporter = emailTransport.createSmtpTransport({});
beforeEach(() => {
  vi.spyOn(emailTransport, "createSmtpTransport").mockReturnValue(transporter);
});
import * as rateLimit from "@/lib/http/rateLimit";

import { createFirestoreFixture } from "@/test/firestoreFixture";
import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "./testFixtures";
import { createOrganizationTeam, teamCommandSchema } from "./team";
import { createOrganizationOfferings } from "./offerings";
import { authorizeOrganizationOperation } from "./policy";

beforeEach(() => {
  vi.spyOn(transporter, "sendMail").mockResolvedValue({ rejected: [] });
  vi.spyOn(rateLimit, "checkRateLimit").mockResolvedValue({
    allowed: true,
    limit: 10,
    remaining: 9,
    resetEpochMs: Date.now() + 3600000,
    retryAfterSeconds: 0,
  });
});
afterEach(() => vi.restoreAllMocks());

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
    team: createOrganizationTeam(fixture.db),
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

describe("organization team access", () => {
  it("requires ownership and verified email, protects the last owner, and rejects stale changes", async () => {
    const { team } = setup();
    await expect(team.read(id, colleague)).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      team.mutate(
        id,
        { ...owner, emailVerified: false },
        {
          action: "invite",
          email: colleague.email,
          role: "steward",
          expectedRevision: 1,
        },
      ),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      team.mutate(id, owner, {
        action: "remove",
        grantId: "owner",
        expectedRevision: 1,
      }),
    ).rejects.toThrow("last owner");
    await expect(
      team.mutate(id, owner, {
        action: "change-role",
        grantId: "owner",
        role: "viewer",
        expectedRevision: 1,
      }),
    ).rejects.toThrow("last owner");
    await expect(
      team.mutate(id, owner, {
        action: "invite",
        email: colleague.email,
        role: "steward",
        expectedRevision: 0,
      }),
    ).rejects.toMatchObject({ status: 409 });
  });
  it("accepts an invitation only for its verified email, does so once, and revokes access immediately", async () => {
    const { team } = setup();
    const created = await team.mutate(id, owner, {
      action: "invite",
      email: colleague.email,
      role: "steward",
      expectedRevision: 1,
    });
    expect(created.invitation).not.toHaveProperty("tokenHash");
    const invitationId = created.invitation!.id;
    const token = created.token!;
    await expect(
      team.invitation(id, invitationId, token, owner, true),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      team.invitation(id, invitationId, "x".repeat(43), colleague, true),
    ).rejects.toMatchObject({ status: 404 });
    expect(
      await team.invitation(id, invitationId, token, colleague, false),
    ).toMatchObject({ accepted: false });
    await expect(team.read(id, colleague)).rejects.toMatchObject({
      status: 404,
    });
    await team.invitation(id, invitationId, token, colleague, true);
    await team.invitation(id, invitationId, token, colleague, true);
    const result = await team.read(id, owner);
    expect(result.organization.revision).toBe(3);
    expect(result.grants).toHaveLength(2);
    const added = result.grants.find((g) => g.subjectId === colleague.uid)!;
    await expect(
      team.mutate(id, colleague, {
        action: "invite",
        email: "third@example.org",
        role: "owner",
        expectedRevision: 3,
      }),
    ).rejects.toMatchObject({ status: 404 });
    await team.mutate(id, owner, {
      action: "remove",
      grantId: added.id,
      expectedRevision: 3,
    });
    await expect(team.read(id, colleague)).rejects.toMatchObject({
      status: 404,
    });
  });
  it("does not reuse an accepted invitation to restore removed access", async () => {
    const { team } = setup();
    const created = await team.mutate(id, owner, {
      action: "invite",
      email: colleague.email,
      role: "steward",
      expectedRevision: 1,
    });
    await team.invitation(
      id,
      created.invitation!.id,
      created.token!,
      colleague,
      true,
    );
    const member = (await team.read(id, owner)).grants.find(
      (grant) => grant.subjectId === colleague.uid,
    )!;
    await team.mutate(id, owner, {
      action: "remove",
      grantId: member.id,
      expectedRevision: 3,
    });
    await expect(
      team.invitation(
        id,
        created.invitation!.id,
        created.token!,
        colleague,
        true,
      ),
    ).rejects.toMatchObject({ status: 410 });
  });

  it("rejects cancelled, expired and unauthorized-inviter invitations", async () => {
    for (const scenario of ["cancelled", "expired", "inviter-removed"]) {
      const { team, fixture } = setup();
      const created = await team.mutate(id, owner, {
        action: "invite",
        email: colleague.email,
        role: "viewer",
        expectedRevision: 1,
      });
      const invitationId = created.invitation!.id;
      if (scenario === "cancelled") {
        await team.mutate(id, owner, {
          action: "revoke-invitation",
          invitationId,
          expectedRevision: 2,
        });
      }
      if (scenario === "expired") {
        const path = `organizationsV2/${id}/invitations/${invitationId}`;
        fixture.seed(path, {
          ...fixture.values.get(path),
          expiresAt: "2020-01-01T00:00:00.000Z",
        });
      }
      if (scenario === "inviter-removed") {
        const path = `organizationsV2/${id}/grants/owner`;
        fixture.seed(path, {
          ...fixture.values.get(path),
          status: "revoked",
          revokedAt: new Date().toISOString(),
        });
      }
      await expect(
        team.invitation(id, invitationId, created.token!, colleague, true),
      ).rejects.toMatchObject({ status: 410 });
    }
  });
  it("supports adding another owner before transferring access", async () => {
    const { team } = setup();
    const created = await team.mutate(id, owner, {
      action: "invite",
      email: colleague.email,
      role: "owner",
      expectedRevision: 1,
    });
    await team.invitation(
      id,
      created.invitation!.id,
      created.token!,
      colleague,
      true,
    );
    await team.mutate(id, owner, {
      action: "change-role",
      grantId: "owner",
      role: "viewer",
      expectedRevision: 3,
    });
    const result = await team.read(id, owner);
    expect(result.canManage).toBe(false);
    expect(result.grants.find((g) => g.subjectId === colleague.uid)?.role).toBe(
      "owner",
    );
  });
  it("validates roles and rejects unsafe document paths", () => {
    expect(
      teamCommandSchema.safeParse({
        action: "remove",
        grantId: "nested/path",
        expectedRevision: 1,
      }).success,
    ).toBe(false);
    const grant = organizationGrantFixture({
      organizationId: id,
      subjectId: colleague.uid,
      role: "viewer",
    });
    for (const operation of [
      "read",
      "publish",
      "manage-grants",
      "edit-authored-fields",
    ] as const) {
      expect(
        authorizeOrganizationOperation({
          actor: { subjectId: colleague.uid, kind: "person" },
          organizationId: id,
          grants: [grant],
          operation,
        }).allowed,
      ).toBe(operation === "read");
    }
  });
});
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
    expect(await offerings.follow(id, draft.id)).toBe(fields.url);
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
    await expect(offerings.follow(id, draft.id)).rejects.toMatchObject({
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
    await expect(offerings.follow(id, draft.id)).rejects.toMatchObject({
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
