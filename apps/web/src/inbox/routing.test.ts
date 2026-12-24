import { describe, expect, it } from "vitest";

import { bareAddress, inboxLocalParts, routeRecipients } from "./routing";

import type { OrganizationRecordV1 } from "@/organizationRecord/contracts";

const lakeside: OrganizationRecordV1 = {
  schemaVersion: 1,
  id: "organization:lakeside",
  slug: "lakeside-makers",
  displayName: "Lakeside Makers",
  aliases: [],
  identityState: "reviewed",
  lifecycle: "active",
  stewardship: "stewarded",
  canonicalWebsite: null,
  authoredDescription: null,
  authoredLinks: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  revision: 1,
};

const organizations = new Map<string, OrganizationRecordV1>([
  [lakeside.slug, lakeside],
  [
    "closed-shop",
    {
      ...lakeside,
      id: "organization:closed",
      slug: "closed-shop",
      lifecycle: "closed",
    },
  ],
  ["tips", { ...lakeside, id: "organization:tips", slug: "tips" }],
]);
const findBySlug = async (slug: string) => organizations.get(slug) ?? null;

describe("inbox routing", () => {
  it("reads bare addresses from display forms", () => {
    expect(
      bareAddress("Lakeside <Lakeside-Makers@In.BuffaloProjects.com>"),
    ).toBe("lakeside-makers@in.buffaloprojects.com");
    expect(bareAddress("no address here")).toBeNull();
    expect(
      inboxLocalParts([
        "someone@example.com",
        "lakeside-makers+oct@in.buffaloprojects.com",
        "lakeside-makers@in.buffaloprojects.com",
      ]),
    ).toEqual(["lakeside-makers"]);
  });

  it("routes an organization slug to that organization", async () => {
    await expect(
      routeRecipients(["lakeside-makers@in.buffaloprojects.com"], findBySlug),
    ).resolves.toEqual({
      ok: true,
      route: {
        kind: "organization",
        organizationId: "organization:lakeside",
        organizationSlug: "lakeside-makers",
        organizationName: "Lakeside Makers",
      },
    });
  });

  it("routes tips@ to a community tip even if an organization has the slug", async () => {
    await expect(
      routeRecipients(["Tips <tips@in.buffaloprojects.com>"], findBySlug),
    ).resolves.toEqual({ ok: true, route: { kind: "tip" } });
  });

  it("refuses unknown, inactive, reserved, and off-domain recipients", async () => {
    await expect(
      routeRecipients(["nobody@in.buffaloprojects.com"], findBySlug),
    ).resolves.toEqual({ ok: false, reason: "unknown-organization" });
    await expect(
      routeRecipients(["closed-shop@in.buffaloprojects.com"], findBySlug),
    ).resolves.toEqual({ ok: false, reason: "inactive-organization" });
    await expect(
      routeRecipients(["postmaster@in.buffaloprojects.com"], findBySlug),
    ).resolves.toEqual({ ok: false, reason: "reserved-address" });
    await expect(
      routeRecipients(["lakeside-makers@buffaloprojects.com"], findBySlug),
    ).resolves.toEqual({ ok: false, reason: "no-inbox-recipient" });
    await expect(
      routeRecipients(["bad_slug!@in.buffaloprojects.com"], findBySlug),
    ).resolves.toEqual({ ok: false, reason: "unknown-organization" });
  });
});
