import {
  BUFFALO_MODULE_CONTRACT_VERSION,
  defineBuffaloModule,
  type BuffaloModuleManifest,
} from "@buffalo/module-contracts";

/**
 * The Events module contract keeps the curated publication pipeline as the
 * canonical owner while exposing its public read and renderer boundaries.
 */
export const EVENTS_MODULE_MANIFEST = defineBuffaloModule({
  contractVersion: BUFFALO_MODULE_CONTRACT_VERSION,
  id: "events",
  version: "1.0.0",
  description:
    "Source-backed local events with explicit occurrences, stable series identity, and validated publication runs.",
  records: [
    {
      id: "events.event",
      version: "1.0.0",
      description:
        "A curated source-owned event whose published record retains explicit occurrences, stable series identity, and source, host-organization, and place identities.",
      stateClass: "public_intelligence",
      canonicalOwner: "data/buffalo-events#EventSourceRecord",
      schema: "events/pipeline#PublishedEvent",
    },
  ],
  sources: [
    {
      id: "events.curated-source",
      version: "1.0.0",
      description:
        "The curated official event records supplied to the Events publication pipeline.",
      authority: "source_owner",
      acquisition: "data/buffalo-events#EVENT_SOURCE_RECORDS",
      supportsRecords: ["events.event"],
    },
  ],
  changes: [],
  capabilities: [
    {
      id: "events.find",
      version: "1.0.0",
      description: "Find a published event by its stable public identity.",
      records: ["events.event"],
      input: "events/capabilities#FindPublishedEventInput",
      output: "events/pipeline#PublishedEvent",
      implementation: "events/capabilities#findPublishedEvent",
      requiredPermissions: [],
    },
  ],
  renderers: [
    {
      id: "events.event-object-renderer",
      version: "1.0.0",
      description:
        "Renders the source-backed public Object surface for one event.",
      records: ["events.event"],
      surfaces: ["object"],
      states: ["first_use", "return"],
      renderer: "surfaces/events#renderEventObject",
    },
  ],
  policies: [
    {
      id: "events.publication-policy",
      version: "1.0.0",
      description:
        "Publish only normalized events with a future explicit occurrence, quarantine invalid source rows, and reject source-ledger or coverage drift.",
      appliesTo: ["events.event"],
      policy: "events/pipeline#validatePublishedEventsSnapshot",
    },
  ],
  evaluations: [
    {
      id: "events.publication-evaluation",
      version: "1.0.0",
      description:
        "Checks curated Event normalization, occurrence publication, source-ledger health, and coverage invariants.",
      targets: ["events.event"],
      suite: "events/pipeline#validatePublishedEventsSnapshot",
    },
  ],
} as const satisfies BuffaloModuleManifest);
