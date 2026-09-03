import { parseOrganizationRecord } from "../src/organizations/contracts";
import { getPublicOrganizations } from "../src/organizations/publicIndex";
import { parseSpaceRecord } from "../src/spaces/contracts";
import { LEGACY_469_SPACE_RECORD } from "../src/spaces/publicIndex";
import { adminDb } from "../src/services/firebaseAdmin";

const applyDraft = process.argv.includes("--apply-469-draft");
const projectArgument = process.argv.find((argument) =>
  argument.startsWith("--project-id="),
);
const projectId = projectArgument?.slice("--project-id=".length).trim() ?? "";
const operatorAuthorityConfirmed = process.argv.includes(
  "--operator-authority-confirmed=469-franklin",
);
const ORGANIZATIONS_COLLECTION = "organizationsV2";
const SPACES_COLLECTION = "spacesV2";
const generatedAt = new Date().toISOString();
const operatorOrganizationId =
  LEGACY_469_SPACE_RECORD.operatorOrganizationIds[0];

if (!operatorOrganizationId) {
  throw new Error("The 469 draft must identify one operator Organization");
}

const operatorOrganization = parseOrganizationRecord({
  schemaVersion: 1,
  id: operatorOrganizationId,
  slug: "469-franklin-makerspace",
  displayName: "469 Franklin Makerspace",
  aliases: ["469 Franklin"],
  identityState: "reviewed",
  lifecycle: "active",
  stewardship: "unclaimed",
  canonicalWebsite: null,
  authoredDescription: null,
  authoredLinks: [],
  createdAt: LEGACY_469_SPACE_RECORD.createdAt,
  updatedAt: LEGACY_469_SPACE_RECORD.updatedAt,
  revision: 1,
});
const draftSpace = parseSpaceRecord(LEGACY_469_SPACE_RECORD);

const plan = {
  generatedAt,
  mode: applyDraft ? "apply-469-draft" : "dry-run",
  sourceBackedOrganizations: getPublicOrganizations().map((organization) => ({
    id: organization.id,
    slug: organization.slug,
    displayName: organization.displayName,
    identityState: organization.identityState,
    note: "Candidate only. No automatic identity merge is written.",
  })),
  draft469: {
    organization: operatorOrganization,
    space: draftSpace,
    publicationBlockedBy: [
      "operator stewardship",
      "operator acceptance",
      "operator-issued manager grant",
      "operator-authored public facts",
      "confirmed canonical Place",
    ],
  },
};

if (!applyDraft) {
  console.log(JSON.stringify(plan, null, 2));
  process.exit(0);
}

function configuredFirebaseProjectId(): string {
  const fromEnvironment =
    process.env["GOOGLE_CLOUD_PROJECT"] ??
    process.env["GCLOUD_PROJECT"] ??
    process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"];
  if (fromEnvironment?.trim()) {
    return fromEnvironment.trim();
  }
  const encodedServiceAccount = process.env["FIREBASE_SERVICE_ACCOUNT_BASE64"];
  if (encodedServiceAccount) {
    try {
      const account = JSON.parse(
        Buffer.from(encodedServiceAccount, "base64").toString("utf8"),
      ) as { project_id?: unknown };
      if (typeof account.project_id === "string" && account.project_id.trim()) {
        return account.project_id.trim();
      }
    } catch {
      // The Firebase initializer reports malformed credentials separately.
    }
  }
  return "";
}

const configuredProjectId = configuredFirebaseProjectId();
if (!projectId || !configuredProjectId || projectId !== configuredProjectId) {
  throw new Error(
    "Apply requires --project-id=<configured Firebase project id> and an exact project match",
  );
}
if (!operatorAuthorityConfirmed) {
  throw new Error(
    "Apply requires documented 469 Franklin operator authority and --operator-authority-confirmed=469-franklin",
  );
}

const organizationRef = adminDb
  .collection(ORGANIZATIONS_COLLECTION)
  .doc(operatorOrganization.id);
const spaceRef = adminDb.collection(SPACES_COLLECTION).doc(draftSpace.id);
const organizationRevisionRef = organizationRef
  .collection("revisions")
  .doc("revision-1-migrate-469-draft");
const spaceRevisionRef = spaceRef
  .collection("revisions")
  .doc("revision-migrate-469-draft");

const result = await adminDb.runTransaction(async (transaction) => {
  const [existingOrganization, existingSpace] = await Promise.all([
    transaction.get(organizationRef),
    transaction.get(spaceRef),
  ]);

  if (existingOrganization.exists) {
    parseOrganizationRecord(existingOrganization.data());
  } else {
    transaction.create(organizationRef, operatorOrganization);
    transaction.create(organizationRevisionRef, {
      schemaVersion: 1,
      id: organizationRevisionRef.id,
      organizationId: operatorOrganization.id,
      aggregateRevision: operatorOrganization.revision,
      actorId: "organization:buffalo-projects",
      reason:
        "Create an unclaimed Organization migration record; operator review required",
      changedFields: ["created"],
      requestId: "migrate-469-draft",
      sourceReferences: ["https://buffaloprojects.com/open-cohort"],
      occurredAt: generatedAt,
    });
  }
  if (existingSpace.exists) {
    parseSpaceRecord(existingSpace.data());
  } else {
    transaction.create(spaceRef, draftSpace);
    transaction.create(spaceRevisionRef, {
      schemaVersion: 1,
      id: spaceRevisionRef.id,
      spaceId: draftSpace.id,
      revision: draftSpace.revision,
      actor: {
        kind: "organization",
        id: "organization:buffalo-projects",
        label: "Buffalo Projects migration",
      },
      reason:
        "Create an unclaimed draft Space migration record; operator acceptance required",
      changedFields: ["created"],
      requestId: "migrate-469-draft",
      sourceIds: ["https://buffaloprojects.com/open-cohort"],
      createdAt: generatedAt,
    });
  }

  return {
    organization: existingOrganization.exists ? "preserved" : "created",
    space: existingSpace.exists ? "preserved" : "created",
  };
});

console.log(JSON.stringify({ ...plan, result }, null, 2));
