import { describe, expect, it, vi } from "vitest";

import { OrganizationCapabilityError } from "@/organizations/capabilities";

import { createPublicOrganizationHandler } from "./handler";

const projection = {
  schemaVersion: 1,
  projectionVersion: "1.0.0",
  generatedAt: "2026-09-02T12:00:00.000Z",
  organization: {
    id: "organization:test",
    slug: "test-organization",
    displayName: "Test Organization",
    aliases: [],
    identityState: "provisional",
    lifecycle: "active",
    stewardship: "unclaimed",
    canonicalWebsite: null,
    authoredDescription: null,
    authoredLinks: [],
    revision: 0,
  },
  jobs: [],
  events: [],
  sources: [],
  observedLocations: [],
  corrections: {
    href: "/organizations/test-organization/corrections",
    note: "Source-backed correction path",
  },
} as const;

describe("GET /api/organizations/[idOrSlug]", () => {
  it("returns the public projection and cache contract", async () => {
    const findOrganization = vi.fn().mockResolvedValue({
      found: true,
      projection,
    });
    const GET = createPublicOrganizationHandler({ findOrganization });

    const response = await GET("test-organization");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(projection);
    expect(response.headers.get("Cache-Control")).toBe(
      "public, max-age=60, s-maxage=300, stale-while-revalidate=3600",
    );
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(findOrganization).toHaveBeenCalledWith({
      idOrSlug: "test-organization",
    });
  });

  it("decodes an encoded Organization id exactly once", async () => {
    const findOrganization = vi.fn().mockResolvedValue({
      found: true,
      projection,
    });
    const GET = createPublicOrganizationHandler({ findOrganization });

    const response = await GET("organization%3Atest");

    expect(response.status).toBe(200);
    expect(findOrganization).toHaveBeenCalledWith({
      idOrSlug: "organization:test",
    });
  });

  it("does not reveal an unknown or non-public Organization", async () => {
    const findOrganization = vi.fn().mockResolvedValue({
      found: false,
      projection: null,
    });
    const GET = createPublicOrganizationHandler({ findOrganization });

    const response = await GET("missing");

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Organization not found" });
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("returns 503 when the canonical public read is unavailable", async () => {
    const findOrganization = vi
      .fn()
      .mockRejectedValue(
        new OrganizationCapabilityError(
          "repository_error",
          "Organization public record could not be read",
        ),
      );
    const GET = createPublicOrganizationHandler({ findOrganization });

    const response = await GET("test-organization");

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "Organization could not be read",
    });
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("rejects path traversal and overlong identities before lookup", async () => {
    const findOrganization = vi.fn();
    const GET = createPublicOrganizationHandler({ findOrganization });

    expect((await GET("../private")).status).toBe(400);
    expect((await GET("%E0%A4%A")).status).toBe(400);
    expect((await GET("x".repeat(201))).status).toBe(400);
    expect(findOrganization).not.toHaveBeenCalled();
  });
});
