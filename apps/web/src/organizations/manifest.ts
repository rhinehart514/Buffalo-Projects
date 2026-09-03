import {
  BUFFALO_MODULE_CONTRACT_VERSION,
  defineBuffaloModule,
  type BuffaloModuleManifest,
} from "@buffalo/module-contracts";

/**
 * Organization is the durable actor module. The manifest contains references
 * only; the composition root decides which static implementations are loaded.
 */
export const ORGANIZATIONS_MODULE_MANIFEST = defineBuffaloModule({
  contractVersion: BUFFALO_MODULE_CONTRACT_VERSION,
  id: "organizations",
  version: "1.0.0",
  description:
    "Durable Organizations with owner-authored information and source-backed public activity projections.",
  records: [
    {
      id: "organizations.organization",
      version: "1.0.0",
      description:
        "A durable local actor that retains its identity, authored facts, stewardship, and source relationships.",
      stateClass: "public_intelligence",
      canonicalOwner:
        "organizations/repository#FirestoreOrganizationRepository",
      schema: "organizations/contracts#OrganizationRecordV1",
    },
    {
      id: "organizations.source-connection",
      version: "1.0.0",
      description:
        "An Organization-authorized connection to an attributable Source with bounded supported domains.",
      stateClass: "read_projection",
      canonicalOwner:
        "organizations/repository#FirestoreOrganizationRepository",
      schema: "organizations/contracts#OrganizationSourceConnectionV1",
    },
  ],
  sources: [
    {
      id: "organizations.source",
      version: "1.0.0",
      description:
        "An attributable source connected by an authorized Organization steward.",
      authority: "source_owner",
      acquisition: "organizations/repository#listSourceConnections",
      supportsRecords: [
        "organizations.organization",
        "organizations.source-connection",
      ],
    },
  ],
  changes: [
    {
      id: "organizations.authored-change",
      version: "1.0.0",
      description:
        "A revision to Organization-authored information or a connected Source relationship.",
      subjectRecords: [
        "organizations.organization",
        "organizations.source-connection",
      ],
      detection: "organizations/repository#listRevisions",
      materialWhen:
        "A steward changes an authored field, lifecycle, stewardship, source connection, or public projection state.",
    },
  ],
  capabilities: [
    {
      id: "organizations.find-public",
      version: "1.0.0",
      description:
        "Find a public Organization from the persisted aggregate or a source-backed provisional read bridge.",
      records: ["organizations.organization"],
      input: "organizations/capabilities#FindOrganizationInput",
      output: "organizations/capabilities#FindOrganizationResult",
      implementation: "organizations/capabilities#findPublicOrganization",
      requiredPermissions: [],
    },
    {
      id: "organizations.read-managed",
      version: "1.0.0",
      description:
        "Read one Organization only after resolving a current resource grant for the named subject.",
      records: ["organizations.organization"],
      input: "organizations/policy#OrganizationAuthorizationRequest",
      output: "organizations/capabilities#ManagedOrganizationRead",
      implementation:
        "organizations/capabilities#authorizeOrganizationCapability",
      requiredPermissions: ["organizations/policy#canReadOrganization"],
    },
    {
      id: "organizations.maintain-authored-fields",
      version: "1.0.0",
      description:
        "Update only Organization-authored fields with a fresh resource grant and expected revision.",
      records: ["organizations.organization"],
      input: "organizations/contracts#OrganizationUpdateInputV1",
      output: "organizations/capabilities#OrganizationMutationResult",
      implementation:
        "organizations/capabilities#updateOrganizationAuthoredFields",
      requiredPermissions: ["organizations/policy#canEditOrganization"],
    },
    {
      id: "organizations.publish",
      version: "1.0.0",
      description:
        "Compile an explicit public Organization projection while preserving Jobs and Events ownership.",
      records: ["organizations.organization"],
      input: "organizations/contracts#OrganizationRecordV1",
      output: "organizations/contracts#OrganizationPublicProjectionV1",
      implementation:
        "organizations/capabilities#publishOrganizationProjection",
      requiredPermissions: ["organizations/policy#canPublishOrganization"],
    },
  ],
  renderers: [
    {
      id: "organizations.organization-object-renderer",
      version: "1.0.0",
      description:
        "Render one source-attributed Organization Object with authored facts and current Jobs and Events references.",
      records: ["organizations.organization"],
      surfaces: ["object", "explore"],
      states: ["first_use", "return"],
      renderer: "surfaces/organizations#renderOrganizationObject",
    },
  ],
  policies: [
    {
      id: "organizations.resource-authorization",
      version: "1.0.0",
      description:
        "Require a named, active, unexpired resource grant for every protected Organization operation.",
      appliesTo: [
        "organizations.organization",
        "organizations.source-connection",
      ],
      policy: "organizations/policy#authorizeOrganizationOperation",
    },
    {
      id: "organizations.publication",
      version: "1.0.0",
      description:
        "Publish active, uncontested Organization identity without inventing geography or source authority.",
      appliesTo: ["organizations.organization"],
      policy: "organizations/policy#isPublicOrganization",
    },
  ],
  evaluations: [
    {
      id: "organizations.contract-evaluation",
      version: "1.0.0",
      description:
        "Validate strict Organization contracts, policy invariants, revisions, and public projection boundaries.",
      targets: [
        "organizations.organization",
        "organizations.source-connection",
      ],
      suite: "organizations/contracts#parseOrganizationRecord",
    },
  ],
} as const satisfies BuffaloModuleManifest);

export const ORGANIZATION_MODULE_MANIFEST: BuffaloModuleManifest =
  ORGANIZATIONS_MODULE_MANIFEST;
