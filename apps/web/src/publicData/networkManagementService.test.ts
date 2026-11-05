import { describe, expect, it } from "vitest";

import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "@/organizations/testFixtures";
import { spaceRecordFixture } from "@/spaces/testFixtures";
import { createFirestoreFixture } from "@/test/firestoreFixture";
import { listManagedResources } from "@/publicData/networkManagementService";

describe("network management discovery", () => {
  it.each([false, true])(
    "shows owner controls for duplicate viewer/owner grants in either order: %s",
    async (reverse) => {
      const fixture = createFirestoreFixture();
      const organization = organizationRecordFixture();
      const owner = organizationGrantFixture({
        id: "z-owner",
        organizationId: organization.id,
      });
      const viewer = organizationGrantFixture({
        ...owner,
        id: "a-viewer",
        role: "viewer",
      });
      fixture.seed(`organizationsV2/${organization.id}`, organization);
      for (const grant of reverse ? [owner, viewer] : [viewer, owner]) {
        fixture.seed(
          `organizationsV2/${organization.id}/grants/${grant.id}`,
          grant,
        );
      }
      expect(
        await listManagedResources(owner.subjectId, { db: fixture.db }),
      ).toEqual([
        expect.objectContaining({
          role: "owner",
          canManage: true,
          permissions: expect.arrayContaining(["manage-grants", "publish"]),
        }),
      ]);
    },
  );

  it.each([
    { status: "revoked" as const },
    { revokedAt: "2026-09-02T00:00:00.000Z" },
    { expiresAt: "2020-01-01T00:00:00.000Z" },
    { effectiveAt: "2099-01-01T00:00:00.000Z" },
    { subjectKind: "service" as const },
    { subjectId: "other-person" },
    { organizationId: "organization:other" },
  ])(
    "does not expose owner controls from a stale or unrelated duplicate: %j",
    async (overrides) => {
      const fixture = createFirestoreFixture();
      const organization = organizationRecordFixture();
      const viewer = organizationGrantFixture({
        id: "z-viewer",
        organizationId: organization.id,
        role: "viewer",
      });
      const owner = organizationGrantFixture({
        ...viewer,
        id: "a-owner",
        role: "owner",
        ...overrides,
      });
      fixture.seed(`organizationsV2/${organization.id}`, organization);
      for (const grant of [owner, viewer]) {
        fixture.seed(
          `organizationsV2/${organization.id}/grants/${grant.id}`,
          grant,
        );
      }
      expect(
        await listManagedResources(viewer.subjectId, { db: fixture.db }),
      ).toEqual([
        expect.objectContaining({
          role: "viewer",
          canManage: false,
          permissions: ["read"],
        }),
      ]);
    },
  );

  it("shows an unaccepted draft to an approved steward of its named operator", async () => {
    const fixture = createFirestoreFixture();
    const organization = organizationRecordFixture();
    const grant = organizationGrantFixture();
    const space = spaceRecordFixture({
      id: "space:operator-draft",
      slug: "operator-draft",
      displayName: "Operator draft",
      lifecycle: "draft",
      operatorOrganizationIds: [organization.id],
      operatorAcceptances: [],
    });
    fixture.seed(`organizationsV2/${organization.id}`, organization);
    fixture.seed(
      `organizationsV2/${organization.id}/grants/${grant.id}`,
      grant,
    );
    fixture.seed(`spacesV2/${space.id}`, space);

    const resources = await listManagedResources(grant.subjectId, {
      db: fixture.db,
    });

    expect(resources).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "space",
          id: space.id,
          role: "operator steward",
          href: "/manage/spaces/space%3Aoperator-draft",
          permissions: ["read-proposed", "confirm-operator"],
        }),
      ]),
    );
  });

  it("does not expose the draft without a current operator grant", async () => {
    const fixture = createFirestoreFixture();
    const organization = organizationRecordFixture();
    const space = spaceRecordFixture({
      id: "space:operator-draft",
      lifecycle: "draft",
      operatorOrganizationIds: [organization.id],
      operatorAcceptances: [],
    });
    fixture.seed(`organizationsV2/${organization.id}`, organization);
    fixture.seed(`spacesV2/${space.id}`, space);

    const resources = await listManagedResources("person:unproven", {
      db: fixture.db,
    });

    expect(resources).toEqual([]);
  });
});
