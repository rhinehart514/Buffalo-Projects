import { describe, expect, it } from "vitest";

import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "../organizations/testFixtures";
import { spaceRecordFixture } from "../spaces/testFixtures";
import { createFirestoreFixture } from "../test/firestoreFixture";
import { listManagedResources } from "./networkManagementService";

describe("network management discovery", () => {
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
