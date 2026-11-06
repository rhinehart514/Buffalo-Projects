import {
  BUFFALO_MODULE_CONTRACT_VERSION,
  defineBuffaloModule,
  type BuffaloModuleManifest,
} from "@buffalo/module-contracts";

/**
 * Describe Jobs' source-backed public index. Manifest references identify
 * owning implementations; consumers invoke capabilities through the runtime.
 */
export const JOBS_MODULE_MANIFEST = defineBuffaloModule({
  contractVersion: BUFFALO_MODULE_CONTRACT_VERSION,
  id: "jobs",
  version: "1.0.0",
  description:
    "Source-backed employment openings published as public intelligence.",
  records: [
    {
      id: "jobs.opening",
      version: "1.0.0",
      description:
        "A normalized employment opening with source evidence and a source-owned continuation URL.",
      stateClass: "public_intelligence",
      canonicalOwner: "jobs/types#JobPosting",
      schema: "jobs/types#JobPosting",
    },
  ],
  sources: [
    {
      id: "jobs.source",
      version: "1.0.0",
      description:
        "A source-owned opening inventory acquired by an approved collector.",
      authority: "source_owner",
      acquisition: "jobs/acquisition#collectConfiguredSource",
      supportsRecords: ["jobs.opening"],
    },
  ],
  // Jobs has no persisted field-level change stream yet. Publication refresh
  // and read-time freshness are policies, not a declared change contract.
  changes: [],
  capabilities: [
    {
      id: "jobs.find-opening",
      version: "1.0.0",
      description:
        "Resolve one published opening by its stable public detail slug.",
      records: ["jobs.opening"],
      input: "jobs/capabilities#FindOpeningInput",
      output: "jobs/capabilities#FindOpeningResult",
      implementation: "jobs/capabilities#findPublishedOpening",
      requiredPermissions: [],
    },
  ],
  renderers: [
    {
      id: "jobs.opening-object-renderer",
      version: "1.0.0",
      description:
        "Renders the source-backed public Object surface for one opening.",
      records: ["jobs.opening"],
      surfaces: ["object"],
      states: ["first_use", "return"],
      renderer: "surfaces/jobs#renderJobOpeningObject",
    },
  ],
  policies: [
    {
      id: "jobs.publication-policy",
      version: "1.0.0",
      description:
        "Publishes only source-backed, safe, current openings and retains recent inventory after bounded failures.",
      appliesTo: ["jobs.opening"],
      policy: "jobs/refresh#applyCollectedPartition",
    },
  ],
  evaluations: [
    {
      id: "jobs.publication-evaluation",
      version: "1.0.0",
      description:
        "Checks the normalized opening and published snapshot invariants before public projection.",
      targets: ["jobs.opening"],
      suite: "jobs/refresh#validatePublishedSnapshot",
    },
  ],
} as const satisfies BuffaloModuleManifest);
