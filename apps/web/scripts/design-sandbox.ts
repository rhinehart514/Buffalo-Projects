import {
  parseOrganizationGrant,
  parseOrganizationRecord,
} from "../src/organizations/contracts";
import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "../src/organizations/testFixtures";
import { parseSpaceGrant, parseSpaceRecord } from "../src/spaces/contracts";
import { LEGACY_469_SPACE_RECORD } from "../src/spaces/publicIndex";
import {
  spaceGrantFixture,
  spaceRecordFixture,
} from "../src/spaces/testFixtures";

export const DESIGN_PROJECT = "demo-buffalo";
export const DESIGN_EMAIL = "designer@example.com";
export const DESIGN_UID = "design-sandbox-designer";
// Public fixture credential, valid only in the loopback Auth emulator.
export const DESIGN_PASSWORD = "BuffaloDesign1";

/** Both services must be explicit loopback emulators before any SDK is used. */
export function assertDesignEmulators(
  projectId: string,
  authHost: string | undefined,
  firestoreHost: string | undefined,
): void {
  if (projectId !== DESIGN_PROJECT) {
    throw new Error("Design data is restricted to demo-buffalo.");
  }
  for (const host of [authHost, firestoreHost]) {
    if (!host || !/^(?:localhost|127\.0\.0\.1):[1-9][0-9]{0,4}$/u.test(host)) {
      throw new Error(
        "Explicit loopback Auth and Firestore emulator hosts are required.",
      );
    }
    const port = Number(host.split(":")[1]);
    if (port > 65535) {
      throw new Error("Invalid emulator port.");
    }
  }
}

export function designRecords(subjectId: string) {
  const organizationId = "organization:jacob-design-sandbox";
  const spaceId = "space:jacob-design-sandbox";
  const organization = parseOrganizationRecord(
    organizationRecordFixture({
      id: organizationId,
      slug: "jacob-design-sandbox",
      displayName: "Design Sandbox Organization (local only)",
      lifecycle: "inactive",
      aliases: [],
      canonicalWebsite: null,
      authoredDescription:
        "Fictional local design fixture. Not a real Organization or public listing.",
      authoredLinks: [],
      revision: 1,
    }),
  );
  const organizationGrant = parseOrganizationGrant(
    organizationGrantFixture({
      id: "grant:design-owner",
      organizationId,
      subjectId,
      issuerId: subjectId,
    }),
  );
  const operator = {
    kind: "organization",
    id: organizationId,
    label: organization.displayName,
  } as const;
  const space = parseSpaceRecord(
    spaceRecordFixture({
      id: spaceId,
      slug: "jacob-design-sandbox-space",
      displayName: "Design Sandbox Space (local only)",
      placeId: "place:jacob-design-sandbox",
      lifecycle: "draft",
      operatorOrganizationIds: [organizationId],
      authoredDescription:
        "Fictional local room for editing layouts and access information. No real venue or availability is represented.",
      canonicalWebsite: null,
      publicAccessSummary:
        "Design fixture only. No attendance or booking is offered.",
      publicCapabilities: [],
      cohortRequests: "closed",
      operatorAcceptances: [],
    }),
  );
  const spaceGrant = parseSpaceGrant(
    spaceGrantFixture({
      id: "grant:design-owner",
      spaceId,
      subjectId,
      role: "owner",
      issuedBy: operator,
    }),
  );
  return [
    { path: `organizationsV2/${organizationId}`, data: organization },
    {
      path: `organizationsV2/${organizationId}/grants/${organizationGrant.id}`,
      data: organizationGrant,
    },
    { path: `spacesV2/${spaceId}`, data: space },
    { path: `spacesV2/${spaceId}/grants/${spaceGrant.id}`, data: spaceGrant },
  ];
}

/** Published examples exist only in demo-buffalo; they do not represent an operator. */
export function publishedDesignRecords(subjectId: string) {
  const organizationId = "organization:integration-review";
  const spaceId = "space:integration-review";
  const effectiveAt = "2026-09-05T12:00:00.000Z";
  const organization = parseOrganizationRecord(
    organizationRecordFixture({
      id: organizationId,
      slug: "integration-review-organization",
      displayName: "Integration Review Organization (local only)",
      aliases: [],
      canonicalWebsite: "https://example.org",
      authoredDescription:
        "Fictional organization for the local design audit. No affiliation, access, or service is offered.",
      authoredLinks: [],
    }),
  );
  const operator = {
    kind: "organization",
    id: organizationId,
    label: organization.displayName,
  } as const;
  const organizationGrant = parseOrganizationGrant(
    organizationGrantFixture({
      id: "grant:integration-owner",
      organizationId,
      subjectId,
      issuerId: subjectId,
    }),
  );
  const space = parseSpaceRecord(
    spaceRecordFixture({
      id: spaceId,
      slug: "integration-review-space",
      displayName: "Integration Review Space (local only)",
      placeId: LEGACY_469_SPACE_RECORD.placeId,
      operatorOrganizationIds: [organizationId],
      authoredDescription:
        "Fictional published layout fixture using an existing Place reference. This is not a real Space or an assertion about 469 Franklin.",
      canonicalWebsite: "https://example.org",
      publicAccessSummary:
        "Local design fixture only. No attendance or booking is offered.",
      cohortRequests: "closed",
      publicCapabilities: [
        {
          id: "capability:review",
          name: "Review the published experience",
          description:
            "Inspect layout, sources, and operator links with representative content.",
          author: operator,
          effectiveAt,
        },
      ],
      operatorAcceptances: [
        { organizationId, acceptedBy: operator, acceptedAt: effectiveAt },
      ],
      fieldAttributions: [
        "displayName",
        "authoredDescription",
        "canonicalWebsite",
        "publicAccessSummary",
      ].map((field) => ({ field, author: operator, effectiveAt })),
    }),
  );
  const spaceGrant = parseSpaceGrant(
    spaceGrantFixture({
      id: "grant:integration-owner",
      spaceId,
      subjectId,
      role: "owner",
      issuedBy: operator,
    }),
  );
  return [
    { path: `organizationsV2/${organizationId}`, data: organization },
    {
      path: `organizationsV2/${organizationId}/grants/${organizationGrant.id}`,
      data: organizationGrant,
    },
    { path: `spacesV2/${spaceId}`, data: space },
    { path: `spacesV2/${spaceId}/grants/${spaceGrant.id}`, data: spaceGrant },
  ];
}
