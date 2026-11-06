import { describe, expect, it } from "vitest";

import { createOrganizationOfferings } from "./offerings";
import { readPublishedBriefs } from "./publicBriefs";
import { createOrganizationRepository } from "./repository";
import { organizationRecordFixture } from "./testFixtures";

import { createFirestoreFixture } from "@/test/firestoreFixture";

function setup() {
  const fixture = createFirestoreFixture();
  const organization = organizationRecordFixture();
  const fields = {
    title: "Community event signup",
    kind: "project",
    description: "Build an attendance form",
    audience: "Builders",
    action: "Inquire",
    url: "https://example.org",
    deadline: null,
    maintainerId: null,
  };
  fixture.seed(`organizationsV2/${organization.id}`, organization);
  fixture.seed(`organizationsV2/${organization.id}/offerings/brief`, {
    ...fields,
    id: "brief",
    organizationId: organization.id,
    state: "published",
    revision: 1,
    createdAt: "2026-10-01T00:00:00Z",
    updatedAt: "2026-10-01T00:00:00Z",
    publishedAt: "2026-10-01T00:00:00Z",
    publishedFields: fields,
    clicks: 0,
  });
  return {
    fixture,
    organization,
    read: () =>
      readPublishedBriefs(
        createOrganizationRepository(fixture.db),
        createOrganizationOfferings(fixture.db),
      ),
  };
}

describe("published organization briefs", () => {
  it("keeps a missing managed organization unavailable even with orphaned malformed grants", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("organizationsV2/missing/grants/orphan", { role: "broken" });
    await expect(
      createOrganizationOfferings(fixture.db).list("missing", {
        uid: "owner",
        email: "owner@example.org",
        emailVerified: true,
      }),
    ).rejects.toMatchObject({
      status: 404,
      message: "Organization unavailable.",
    });
  });

  it("reads the last published edition while a new edit remains private", async () => {
    const { fixture, organization, read } = setup();
    const path = `organizationsV2/${organization.id}/offerings/brief`;
    fixture.seed(path, {
      ...fixture.values.get(path),
      state: "draft",
      title: "Private replacement",
      description: "Unpublished notes",
    });
    expect((await read())[0]?.offering).toMatchObject({
      title: "Community event signup",
      description: "Build an attendance form",
    });
    expect(JSON.stringify(await read())).not.toContain("Unpublished notes");
  });
  it("withdraws the brief when its organization is inactive, disputed or unclaimed", async () => {
    for (const changes of [
      { lifecycle: "inactive" },
      { stewardship: "disputed" },
      { stewardship: "unclaimed" },
    ]) {
      const { fixture, organization, read } = setup();
      fixture.seed(`organizationsV2/${organization.id}`, {
        ...organization,
        ...changes,
      });
      expect(await read()).toEqual([]);
    }
  });
  it("excludes closed or expired offerings", async () => {
    for (const changes of [
      { state: "closed" },
      { deadline: "2020-01-01T00:00:00Z", publishedFields: null },
    ]) {
      const { fixture, organization, read } = setup();
      const path = `organizationsV2/${organization.id}/offerings/brief`;
      fixture.seed(path, { ...fixture.values.get(path), ...changes });
      expect(await read()).toEqual([]);
    }
  });
});
