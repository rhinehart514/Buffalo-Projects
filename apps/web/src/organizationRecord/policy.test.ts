import { describe, expect, it } from "vitest";

import {
  authorizeOrganizationOperation,
  canPublishOrganization,
  isOrganizationGrantActive,
  isPublicOrganization,
  validateOrganizationPolicy,
  type OrganizationActor,
} from "./policy";
import type { OrganizationGrantV1, OrganizationRecordV1 } from "./contracts";

const ORGANIZATION: OrganizationRecordV1 = {
  schemaVersion: 1,
  id: "organization:example",
  slug: "example-works",
  displayName: "Example Works",
  aliases: ["Example"],
  identityState: "reviewed",
  lifecycle: "active",
  stewardship: "stewarded",
  canonicalWebsite: "https://example.com",
  authoredDescription: "A source-backed organization.",
  authoredLinks: [],
  createdAt: "2026-09-01T00:00:00.000Z",
  updatedAt: "2026-09-02T00:00:00.000Z",
  revision: 1,
};

const OWNER: OrganizationGrantV1 = {
  schemaVersion: 1,
  id: "grant-owner",
  organizationId: ORGANIZATION.id,
  subjectId: "person-owner",
  subjectKind: "person",
  role: "owner",
  issuerId: "person-owner",
  status: "active",
  effectiveAt: "2026-09-01T00:00:00.000Z",
  expiresAt: null,
  revokedAt: null,
  createdAt: "2026-09-01T00:00:00.000Z",
  updatedAt: "2026-09-01T00:00:00.000Z",
  revision: 1,
};

const STEWARD: OrganizationGrantV1 = {
  ...OWNER,
  id: "grant-steward",
  subjectId: "person-steward",
  role: "steward",
};

const person = (subjectId: string): OrganizationActor => ({
  subjectId,
  kind: "person",
});

describe("Organization policy", () => {
  it("requires a current grant for the exact resource and role operation", () => {
    expect(
      authorizeOrganizationOperation({
        actor: person("person-steward"),
        organizationId: ORGANIZATION.id,
        grants: [STEWARD],
        operation: "edit-authored-fields",
        now: "2026-09-02T12:00:00.000Z",
      }),
    ).toMatchObject({ allowed: true, reason: "allowed" });

    expect(
      authorizeOrganizationOperation({
        actor: person("person-steward"),
        organizationId: ORGANIZATION.id,
        grants: [STEWARD],
        operation: "manage-grants",
        now: "2026-09-02T12:00:00.000Z",
      }),
    ).toMatchObject({ allowed: false, reason: "missing-grant" });

    expect(
      authorizeOrganizationOperation({
        actor: person("person-steward"),
        organizationId: "organization:other",
        grants: [STEWARD],
        operation: "edit-authored-fields",
        now: "2026-09-02T12:00:00.000Z",
      }),
    ).toMatchObject({ allowed: false, reason: "wrong-resource" });
  });

  it("checks revocation, effective time, expiry, and service scopes", () => {
    expect(isOrganizationGrantActive(OWNER, "2026-09-02T12:00:00.000Z")).toBe(
      true,
    );
    expect(
      isOrganizationGrantActive(
        { ...OWNER, effectiveAt: "2026-09-03T00:00:00.000Z" },
        "2026-09-02T12:00:00.000Z",
      ),
    ).toBe(false);
    expect(
      isOrganizationGrantActive(
        { ...OWNER, expiresAt: "2026-09-02T00:00:00.000Z" },
        "2026-09-02T12:00:00.000Z",
      ),
    ).toBe(false);
    expect(
      authorizeOrganizationOperation({
        actor: { subjectId: "service-1", kind: "service", scopes: [] },
        organizationId: ORGANIZATION.id,
        grants: [
          {
            ...OWNER,
            subjectId: "service-1",
            subjectKind: "service",
          },
        ],
        operation: "publish",
        now: "2026-09-02T12:00:00.000Z",
      }),
    ).toMatchObject({ allowed: false, reason: "service-scope-missing" });
  });

  it("unions current duplicate roles independently of grant order", () => {
    const steward = { ...OWNER, id: "old-claim", role: "steward" as const };
    for (const grants of [
      [steward, OWNER],
      [OWNER, steward],
    ]) {
      for (const operation of ["read", "publish", "manage-grants"] as const) {
        expect(
          authorizeOrganizationOperation({
            actor: person(OWNER.subjectId),
            organizationId: ORGANIZATION.id,
            grants,
            operation,
            now: "2026-09-02T12:00:00.000Z",
          }),
        ).toMatchObject({ allowed: true, grant: OWNER });
      }
    }
  });

  it.each([
    { status: "revoked" as const },
    { revokedAt: "2026-09-02T00:00:00.000Z" },
    { expiresAt: "2026-09-02T00:00:00.000Z" },
    { effectiveAt: "2026-09-03T00:00:00.000Z" },
    { subjectId: "another-owner" },
    { subjectKind: "service" as const },
    { organizationId: "organization:other" },
  ])(
    "does not derive owner authority from a stale or unrelated duplicate: %j",
    (overrides) => {
      const steward = {
        ...OWNER,
        id: "current-steward",
        role: "steward" as const,
      };
      const unavailableOwner = { ...OWNER, ...overrides };
      for (const grants of [
        [unavailableOwner, steward],
        [steward, unavailableOwner],
      ]) {
        expect(
          authorizeOrganizationOperation({
            actor: person(OWNER.subjectId),
            organizationId: ORGANIZATION.id,
            grants,
            operation: "manage-grants",
            now: "2026-09-02T12:00:00.000Z",
          }).allowed,
        ).toBe(false);
        expect(
          authorizeOrganizationOperation({
            actor: person(OWNER.subjectId),
            organizationId: ORGANIZATION.id,
            grants,
            operation: "publish",
            now: "2026-09-02T12:00:00.000Z",
          }).allowed,
        ).toBe(true);
      }
    },
  );

  it("retains an effective manager when one duplicate owner grant is revoked", () => {
    const revokedOwner = {
      ...OWNER,
      id: "old-owner",
      status: "revoked" as const,
    };
    const otherOwner = { ...OWNER, id: "invited-owner" };
    expect(
      authorizeOrganizationOperation({
        actor: person(OWNER.subjectId),
        organizationId: ORGANIZATION.id,
        grants: [revokedOwner, otherOwner],
        operation: "manage-grants",
        now: "2026-09-02T12:00:00.000Z",
      }),
    ).toMatchObject({ allowed: true, grant: otherOwner });
  });

  it("keeps global administration bounded to reasoned review operations", () => {
    const admin: OrganizationActor = {
      subjectId: "admin-1",
      kind: "person",
      globalAdmin: true,
    };
    expect(
      authorizeOrganizationOperation({
        actor: admin,
        organizationId: ORGANIZATION.id,
        grants: [],
        operation: "review-projection",
      }),
    ).toMatchObject({ allowed: false, reason: "admin-reason-required" });
    expect(
      authorizeOrganizationOperation({
        actor: admin,
        organizationId: ORGANIZATION.id,
        grants: [],
        operation: "review-projection",
        administrativeReason: "Resolve source collision",
      }),
    ).toMatchObject({ allowed: true, reason: "allowed" });
    expect(
      authorizeOrganizationOperation({
        actor: admin,
        organizationId: ORGANIZATION.id,
        grants: [],
        operation: "edit-authored-fields",
        administrativeReason: "Resolve source collision",
      }),
    ).toMatchObject({ allowed: false, reason: "admin-operation-not-allowed" });
  });

  it("does not publish contested, disputed, or inactive aggregates", () => {
    expect(isPublicOrganization(ORGANIZATION)).toBe(true);
    expect(
      isPublicOrganization({ ...ORGANIZATION, identityState: "contested" }),
    ).toBe(false);
    expect(
      canPublishOrganization(
        person("person-owner"),
        { ...ORGANIZATION, stewardship: "disputed" },
        [OWNER],
      ),
    ).toBe(false);
    expect(
      canPublishOrganization(person("person-owner"), ORGANIZATION, [OWNER]),
    ).toBe(true);
  });

  it("reports aggregate invariants separately from wire validation", () => {
    expect(
      validateOrganizationPolicy({
        ...ORGANIZATION,
        aliases: ["Example", "example"],
      }),
    ).toEqual([{ field: "aliases", message: "Aliases must be unique" }]);
  });
});
