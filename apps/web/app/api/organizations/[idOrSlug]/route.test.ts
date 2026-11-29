import { describe, expect, it, vi } from "vitest";

import { OrganizationCapabilityError } from "@/organizations/capabilities";

import { organizationPublicJsonSchema } from "@/organizations/publicJson";
import type { PublicEngagementCredit } from "@/projectEngagements/contracts";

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
    const GET = createPublicOrganizationHandler({
      findOrganization,
      readCredits: vi.fn(async () => []),
    });

    const response = await GET("test-organization");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ...projection,
      organizationCredits: [],
    });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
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
    const GET = createPublicOrganizationHandler({
      findOrganization,
      readCredits: vi.fn(async () => []),
    });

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
    const GET = createPublicOrganizationHandler({
      findOrganization,
      readCredits: vi.fn(async () => []),
    });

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
    const GET = createPublicOrganizationHandler({
      findOrganization,
      readCredits: vi.fn(async () => []),
    });

    const response = await GET("test-organization");

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "Organization could not be read",
    });
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("rejects path traversal and overlong identities before lookup", async () => {
    const findOrganization = vi.fn();
    const GET = createPublicOrganizationHandler({
      findOrganization,
      readCredits: vi.fn(async () => []),
    });

    expect((await GET("../private")).status).toBe(400);
    expect((await GET("%E0%A4%A")).status).toBe(400);
    expect((await GET("x".repeat(201))).status).toBe(400);
    expect(findOrganization).not.toHaveBeenCalled();
  });
});

const credit: PublicEngagementCredit = {
  id: "engagement-1",
  role: "requester",
  label: "Built for",
  partyLabel: "Asked for",
  party: {
    kind: "organization",
    id: "organization:test",
    name: "Test Organization",
    path: "/organizations/test-organization",
  },
  projectTitle: "Booking page",
  projectPath: "/b/maker/booking-page",
  creditedAt: "2026-10-07T15:00:00.000Z",
};

/** The fields agents already read: this shape does not change. */
const creditJson = {
  id: "engagement-1",
  role: "requester",
  label: "Built for",
  organizationId: "organization:test",
  organizationName: "Test Organization",
  organizationSlug: "test-organization",
  projectTitle: "Booking page",
  projectPath: "/b/maker/booking-page",
  creditedAt: "2026-10-07T15:00:00.000Z",
};

it("includes only explicit public credit fields from the canonical public credit reader", async () => {
  const readCredits = vi.fn(async () => [
    {
      ...credit,
      ownerId: "private-owner",
      message: "private proposal",
      delivery: { note: "private source" },
    },
  ]);
  const GET = createPublicOrganizationHandler({
    findOrganization: vi.fn(async () => ({ found: true, projection })),
    readCredits,
  });
  const response = await GET("test-organization");
  const body = organizationPublicJsonSchema.parse(await response.json());
  expect(body.organizationCredits).toEqual([creditJson]);
  expect(readCredits).toHaveBeenCalledWith("organization:test");
  expect(response.headers.get("Cache-Control")).toBe("no-store");
});

it("rereads credits after withdrawal instead of serving a cached consent decision", async () => {
  const readCredits = vi
    .fn()
    .mockResolvedValueOnce([credit])
    .mockResolvedValueOnce([]);
  const GET = createPublicOrganizationHandler({
    findOrganization: vi.fn(async () => ({ found: true, projection })),
    readCredits,
  });
  const first = await GET("test-organization");
  expect(
    organizationPublicJsonSchema.parse(await first.json()).organizationCredits,
  ).toEqual([creditJson]);
  const second = await GET("test-organization");
  expect(
    organizationPublicJsonSchema.parse(await second.json()).organizationCredits,
  ).toEqual([]);
  expect(readCredits).toHaveBeenCalledTimes(2);
  expect(second.headers.get("Cache-Control")).toBe("no-store");
});

it("reports a credit read outage without presenting accepted work as empty", async () => {
  const GET = createPublicOrganizationHandler({
    findOrganization: vi.fn(async () => ({ found: true, projection })),
    readCredits: vi.fn().mockRejectedValue(new Error("offline")),
  });
  const response = await GET("test-organization");
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({
    error: "Organization could not be read",
  });
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
});

it("never reads credits when the organization is private or absent", async () => {
  const readCredits = vi.fn(async () => [credit]);
  const GET = createPublicOrganizationHandler({
    findOrganization: vi.fn(async () => ({ found: false, projection: null })),
    readCredits,
  });
  expect((await GET("private")).status).toBe(404);
  expect(readCredits).not.toHaveBeenCalled();
});
