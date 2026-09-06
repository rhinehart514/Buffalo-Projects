import { describe, expect, it } from "vitest";

import {
  embedConfigurationSchema,
  type EmbedConfigurationV1,
} from "./contracts";
import { withSpaceConfiguration } from "./spaceConfiguration";

import type { PublicSpaceProjectionV1 } from "@/spaces/projections";

const space: PublicSpaceProjectionV1 = {
  schemaVersion: 1,
  projectionVersion: "1.0.0",
  id: "space:room",
  slug: "room",
  displayName: "Room",
  placeId: "place:room",
  place: { id: "place:room", label: "Room" },
  lifecycle: "active",
  operatorOrganizationIds: ["organization:operator"],
  operatorOrganizations: [{ id: "organization:operator", name: "Operator" }],
  authoredDescription: null,
  canonicalWebsite: "https://operator.example",
  publicAccessSummary: null,
  publicCapabilities: [],
  publicAvailability: null,
  cohortRequests: "closed",
  allowedEmbedOrigins: ["https://operator.example"],
  links: { detail: "/spaces/room", correction: null, request: null },
  sources: [],
  revision: 1,
  updatedAt: "2026-09-05T12:00:00.000Z",
};

function repository(
  published: PublicSpaceProjectionV1 | null = space,
  configuration: EmbedConfigurationV1 | null = null,
) {
  return withSpaceConfiguration({
    configurations: { findByResource: async () => configuration },
    resolveSpace: async () => published,
  });
}

async function initialConfiguration() {
  return embedConfigurationSchema.parse(
    await repository().findByResource("space", space.id),
  );
}

describe("Space website configuration", () => {
  it("turns the published operator's origins into a usable configuration", async () => {
    const result = await initialConfiguration();
    expect(result.allowedOrigins).toEqual(["https://operator.example"]);
    expect(result.resourceId).toBe(space.id);
    expect(result.sections).toContain("participation");
  });

  it("does not enable unpublished, mismatched, or unconfigured Spaces", async () => {
    for (const projection of [
      null,
      { ...space, lifecycle: "draft" } as const,
      { ...space, id: "space:other" },
      { ...space, allowedEmbedOrigins: [] },
      { ...space, allowedEmbedOrigins: ["http://operator.example"] },
    ]) {
      expect(
        await repository(projection).findByResource("space", space.id),
      ).toBeNull();
    }
  });

  it("constrains saved configuration to current operator origins and preserves revocation", async () => {
    const initial = await initialConfiguration();
    const revokedAt = "2026-09-05T13:00:00.000Z";
    const result = embedConfigurationSchema.parse(
      await repository(
        { ...space, allowedEmbedOrigins: ["https://new.example"] },
        { ...initial, revokedAt },
      ).findByResource("space", space.id),
    );
    expect(result.allowedOrigins).toEqual([]);
    expect(result.revokedAt).toBe(revokedAt);
  });

  it("normalizes exact origins before intersecting them", async () => {
    const initial = await initialConfiguration();
    const result = embedConfigurationSchema.parse(
      await repository(
        { ...space, allowedEmbedOrigins: ["https://OPERATOR.example:443/"] },
        initial,
      ).findByResource("space", space.id),
    );
    expect(result.allowedOrigins).toEqual(["https://operator.example"]);
  });

  it("fails closed on malformed stored configuration instead of enabling defaults", async () => {
    const adapter = withSpaceConfiguration({
      configurations: { findByResource: async () => ({ invalid: true }) },
      resolveSpace: async () => space,
    });
    await expect(adapter.findByResource("space", space.id)).rejects.toThrow(
      "Embed configuration does not match its resource",
    );
  });

  it("does not derive configuration for an Organization", async () => {
    expect(
      await repository().findByResource(
        "organization",
        "organization:operator",
      ),
    ).toBeNull();
  });
});
