import { describe, expect, it } from "vitest";

import { findPublicOrganization } from "./capabilities";
import { getPublicOrganizations } from "./publicIndex";
import type { OrganizationRepository } from "./repository";

function organizationRepositoryFixture(
  overrides: Partial<OrganizationRepository>,
): OrganizationRepository {
  // SAFETY: Each test supplies every repository method its exercised capability path can call.
  return overrides as OrganizationRepository;
}

describe("Organization public capability", () => {
  it("keeps source-backed Organizations readable before organizationsV2 is populated", async () => {
    const expected = getPublicOrganizations()[0];
    expect(expected).toBeDefined();
    if (!expected) {
      throw new Error(
        "Expected current Jobs or Events to name an Organization",
      );
    }
    const unavailableRepository = organizationRepositoryFixture({
      get: async () => {
        throw new Error("Firestore unavailable");
      },
      getBySlug: async () => {
        throw new Error("Firestore unavailable");
      },
    });

    const result = await findPublicOrganization(
      { idOrSlug: expected.slug },
      unavailableRepository,
      { generatedAt: "2026-09-02T12:00:00.000Z" },
    );

    expect(result).toMatchObject({
      found: true,
      projection: {
        organization: {
          id: expected.id,
          slug: expected.slug,
          stewardship: "unclaimed",
        },
      },
    });
  });

  it("returns the source-backed fallback when the datastore read never settles", async () => {
    const expected = getPublicOrganizations()[0];
    expect(expected).toBeDefined();
    if (!expected) {
      throw new Error("Expected a source-backed Organization fixture");
    }
    const never = new Promise<null>(() => undefined);
    const repository = organizationRepositoryFixture({
      get: () => never,
      getBySlug: () => never,
    });

    const result = await findPublicOrganization(
      { idOrSlug: expected.slug },
      repository,
      { generatedAt: "2026-09-02T12:00:00.000Z" },
      5,
    );

    expect(result).toMatchObject({
      found: true,
      projection: { organization: { id: expected.id } },
    });
  });
});
