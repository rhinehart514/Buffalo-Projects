import {
  organizationGrantSchema,
  organizationRecordSchema,
} from "@buffalo/schema";
import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "../src/organizationRecord/testFixtures";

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
  const organization = organizationRecordSchema.parse(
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
  const organizationGrant = organizationGrantSchema.parse(
    organizationGrantFixture({
      id: "grant:design-owner",
      organizationId,
      subjectId,
      issuerId: subjectId,
    }),
  );
  return [
    { path: `organizationsV2/${organizationId}`, data: organization },
    {
      path: `organizationsV2/${organizationId}/grants/${organizationGrant.id}`,
      data: organizationGrant,
    },
  ];
}

/** Published examples exist only in demo-buffalo; they do not represent an operator. */
export function publishedDesignRecords(subjectId: string) {
  const organizationId = "organization:integration-review";
  const organization = organizationRecordSchema.parse(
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
  const organizationGrant = organizationGrantSchema.parse(
    organizationGrantFixture({
      id: "grant:integration-owner",
      organizationId,
      subjectId,
      issuerId: subjectId,
    }),
  );
  return [
    { path: `organizationsV2/${organizationId}`, data: organization },
    {
      path: `organizationsV2/${organizationId}/grants/${organizationGrant.id}`,
      data: organizationGrant,
    },
  ];
}
