import { describe, expect, it } from "vitest";

import { findPublicOrganization } from "./capabilities";
import { getPublicOrganizations } from "./publicIndex";
import type { OrganizationRepository } from "./repository";

describe("Organization public capability", () => {
  it("keeps source-backed Organizations readable before organizationsV2 is populated", async () => {
    const expected = getPublicOrganizations()[0];
    expect(expected).toBeDefined();
    if (!expected) {
      throw new Error(
        "Expected current Jobs or Events to name an Organization",
      );
    }
    const unavailableRepository = {
      get: async () => {
        throw new Error("Firestore unavailable");
      },
      getBySlug: async () => {
        throw new Error("Firestore unavailable");
      },
    } as unknown as OrganizationRepository;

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
});
