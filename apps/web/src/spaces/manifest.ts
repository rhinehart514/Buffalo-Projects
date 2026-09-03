import {
  BUFFALO_MODULE_CONTRACT_VERSION,
  defineBuffaloModule,
  type BuffaloModuleManifest,
} from "@buffalo/module-contracts";

/**
 * The Space module exposes inert contract descriptors. Execution remains in
 * the capability composition root after server authorization and policy
 * checks; the manifest never grants access by itself.
 */
export const SPACES_MODULE_MANIFEST = defineBuffaloModule({
  contractVersion: BUFFALO_MODULE_CONTRACT_VERSION,
  id: "spaces",
  version: "1.0.0",
  description:
    "Operator-controlled physical Spaces anchored to canonical Places and connected to source-owned local activity.",
  records: [
    {
      id: "spaces.space",
      version: "1.0.0",
      description:
        "A versioned Space record with operator-authored access, capabilities, availability, and reversible lifecycle.",
      stateClass: "public_intelligence",
      canonicalOwner: "spaces/contracts#SpaceRecordV1",
      schema: "spaces/contracts#SpaceRecordV1",
    },
  ],
  sources: [
    {
      id: "spaces.operator-authored",
      version: "1.0.0",
      description:
        "Operator-authored Space facts with explicit authority and effective dates.",
      authority: "source_owner",
      acquisition: "spaces/capabilities#readSpace",
      supportsRecords: ["spaces.space"],
    },
  ],
  changes: [],
  capabilities: [
    {
      id: "spaces.find",
      version: "1.0.0",
      description: "Find a published Space by its stable public identity.",
      records: ["spaces.space"],
      input: "spaces/capabilities#FindSpaceInput",
      output: "spaces/capabilities#FindSpaceResult",
      implementation: "spaces/capabilities#findPublishedSpace",
      requiredPermissions: [],
    },
    {
      id: "spaces.update",
      version: "1.0.0",
      description:
        "Update operator-authored Space fields after checking a resource grant and revision.",
      records: ["spaces.space"],
      input: "spaces/contracts#SpaceMutationContext",
      output: "spaces/contracts#SpaceRecordV1",
      implementation: "spaces/capabilities#updateSpace",
      requiredPermissions: ["spaces/permissions#manage"],
    },
    {
      id: "spaces.publish",
      version: "1.0.0",
      description:
        "Publish a Space only after Place, operator, authorship, and manager readiness checks.",
      records: ["spaces.space"],
      input: "spaces/contracts#SpaceMutationContext",
      output: "spaces/contracts#SpaceRecordV1",
      implementation: "spaces/capabilities#publishSpace",
      requiredPermissions: ["spaces/permissions#publish"],
    },
    {
      id: "spaces.request-use",
      version: "1.0.0",
      description: "Submit a privacy-minimized request to use an active Space.",
      records: ["spaces.space"],
      input: "spaces/contracts#SpaceUseRequestV1",
      output: "spaces/contracts#SpaceUseRequestV1",
      implementation: "spaces/capabilities#requestSpaceUse",
      requiredPermissions: ["spaces/permissions#read"],
    },
  ],
  // Space has a public projection, but no CompiledSurface renderer adapter is
  // registered until the projection is composed with the shared surface
  // slots. Keeping this collection empty prevents a descriptive reference
  // from pretending to be executable.
  renderers: [],
  policies: [
    {
      id: "spaces.publication-policy",
      version: "1.0.0",
      description:
        "Publish only an active operator-controlled Space with an evidence-supported Place, accepted operator, active manager, and attributed public facts.",
      appliesTo: ["spaces.space"],
      policy: "spaces/policy#assessSpacePublication",
    },
  ],
  evaluations: [
    {
      id: "spaces.publication-evaluation",
      version: "1.0.0",
      description:
        "Checks Space contract, lifecycle, operator authority, public projection safety, and Event Place linkage.",
      targets: ["spaces.space"],
      suite: "spaces/policy#assessSpacePublication",
    },
  ],
} as const satisfies BuffaloModuleManifest);

/** Singular alias for callers that name the module after the domain noun. */
export const SPACE_MODULE_MANIFEST = SPACES_MODULE_MANIFEST;
