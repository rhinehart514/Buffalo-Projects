import type {
  OrganizationGrantV1,
  OrganizationIdentityResolutionV1,
  OrganizationInvitationV1,
  OrganizationRecordV1,
  OrganizationSourceConnectionV1,
} from "@/organizationRecord/contracts";

export const ORGANIZATION_NOW = "2026-09-02T12:00:00.000Z";
export const ORGANIZATION_LATER = "2026-09-03T12:00:00.000Z";
export const ORGANIZATION_ACTOR = "person:operator";

export function organizationRecordFixture(
  overrides: Partial<OrganizationRecordV1> = {},
): OrganizationRecordV1 {
  return {
    schemaVersion: 1,
    id: "organization:one",
    slug: "one-organization",
    displayName: "One Organization",
    aliases: ["One Org"],
    identityState: "reviewed",
    lifecycle: "active",
    stewardship: "stewarded",
    canonicalWebsite: "https://organization.example",
    authoredDescription: "A source-backed organization.",
    authoredLinks: [
      {
        kind: "website",
        label: "Website",
        url: "https://organization.example",
      },
    ],
    createdAt: ORGANIZATION_NOW,
    updatedAt: ORGANIZATION_NOW,
    revision: 0,
    ...overrides,
  };
}

export function organizationGrantFixture(
  overrides: Partial<OrganizationGrantV1> = {},
): OrganizationGrantV1 {
  return {
    schemaVersion: 1,
    id: "grant:operator",
    organizationId: "organization:one",
    subjectId: ORGANIZATION_ACTOR,
    subjectKind: "person",
    role: "owner",
    issuerId: ORGANIZATION_ACTOR,
    status: "active",
    effectiveAt: ORGANIZATION_NOW,
    expiresAt: null,
    revokedAt: null,
    createdAt: ORGANIZATION_NOW,
    updatedAt: ORGANIZATION_NOW,
    revision: 0,
    ...overrides,
  };
}

export function organizationSourceFixture(
  overrides: Partial<OrganizationSourceConnectionV1> = {},
): OrganizationSourceConnectionV1 {
  return {
    schemaVersion: 1,
    id: "source-connection:one",
    organizationId: "organization:one",
    sourceId: "source:one",
    canonicalUrl: "https://source.example/organizations/one",
    sourceOwnerName: "Source owner",
    acquisitionMethod: "owner-provided",
    rights: "Public organization facts may be read.",
    supportedDomains: ["organizations", "jobs", "events"],
    status: "active",
    checkedAt: ORGANIZATION_NOW,
    failureReason: null,
    createdAt: ORGANIZATION_NOW,
    updatedAt: ORGANIZATION_NOW,
    revision: 0,
    ...overrides,
  };
}

export function organizationInvitationFixture(
  overrides: Partial<OrganizationInvitationV1> = {},
): OrganizationInvitationV1 {
  return {
    schemaVersion: 1,
    id: "invitation:one",
    organizationId: "organization:one",
    intendedRole: "steward",
    invitedAddress: "steward@example.com",
    inviterId: ORGANIZATION_ACTOR,
    tokenHash: "hash:one",
    expiresAt: "2026-10-01T00:00:00.000Z",
    acceptedSubjectId: null,
    state: "pending",
    createdAt: ORGANIZATION_NOW,
    updatedAt: ORGANIZATION_NOW,
    revision: 0,
    ...overrides,
  };
}

export function organizationResolutionFixture(
  overrides: Partial<OrganizationIdentityResolutionV1> = {},
): OrganizationIdentityResolutionV1 {
  return {
    schemaVersion: 1,
    id: "resolution:one",
    fromIdentityId: "identity:legacy",
    organizationId: "organization:one",
    state: "active",
    reason: "Source owner confirmed the identity.",
    evidence: [
      {
        sourceId: "source:one",
        observedAt: ORGANIZATION_NOW,
        note: "The source names the same organization.",
      },
    ],
    reviewerId: ORGANIZATION_ACTOR,
    reviewedAt: ORGANIZATION_NOW,
    reversedAt: null,
    ...overrides,
  };
}
