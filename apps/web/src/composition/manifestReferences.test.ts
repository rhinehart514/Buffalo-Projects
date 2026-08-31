import { describe, expect, it } from "vitest";

import { EVENT_SOURCE_RECORDS } from "@/data/buffalo-events";
import { findPublishedEvent } from "@/events/capabilities";
import { validatePublishedEventsSnapshot } from "@/events/pipeline";
import { collectConfiguredSource } from "@/jobs/acquisition";
import { findPublishedOpening } from "@/jobs/capabilities";
import {
  applyCollectedPartition,
  validatePublishedSnapshot,
} from "@/jobs/refresh";
import { renderEventObject } from "@/surfaces/events";
import { renderJobOpeningObject } from "@/surfaces/jobs";

import { BUFFALO_MODULE_MANIFESTS } from "./runtime";

const RUNTIME_REFERENCES: Readonly<Record<string, unknown>> = Object.freeze({
  "jobs/acquisition#collectConfiguredSource": collectConfiguredSource,
  "jobs/capabilities#findPublishedOpening": findPublishedOpening,
  "jobs/refresh#applyCollectedPartition": applyCollectedPartition,
  "jobs/refresh#validatePublishedSnapshot": validatePublishedSnapshot,
  "surfaces/jobs#renderJobOpeningObject": renderJobOpeningObject,
  "data/buffalo-events#EVENT_SOURCE_RECORDS": EVENT_SOURCE_RECORDS,
  "events/capabilities#findPublishedEvent": findPublishedEvent,
  "events/pipeline#validatePublishedEventsSnapshot":
    validatePublishedEventsSnapshot,
  "surfaces/events#renderEventObject": renderEventObject,
});

const TYPE_REFERENCES = new Set([
  "jobs/types#JobPosting",
  "jobs/capabilities#FindOpeningInput",
  "jobs/capabilities#FindOpeningResult",
  "data/buffalo-events#EventSourceRecord",
  "events/pipeline#PublishedEvent",
  "events/capabilities#FindPublishedEventInput",
]);

function manifestReferences(): readonly string[] {
  return BUFFALO_MODULE_MANIFESTS.flatMap((manifest) => [
    ...manifest.records.flatMap(({ canonicalOwner, schema }) => [
      canonicalOwner,
      schema,
    ]),
    ...manifest.sources.map(({ acquisition }) => acquisition),
    ...manifest.changes.map(({ detection }) => detection),
    ...manifest.capabilities.flatMap(
      ({ input, output, implementation, requiredPermissions }) => [
        input,
        output,
        implementation,
        ...requiredPermissions,
      ],
    ),
    ...manifest.renderers.map(({ renderer }) => renderer),
    ...manifest.policies.map(({ policy }) => policy),
    ...manifest.evaluations.map(({ suite }) => suite),
  ]);
}

describe("Buffalo manifest implementation references", () => {
  it("keeps every reference attached to a static runtime or type owner", () => {
    const unresolved = manifestReferences().filter(
      (reference) =>
        !(reference in RUNTIME_REFERENCES) && !TYPE_REFERENCES.has(reference),
    );

    expect(unresolved).toEqual([]);
  });
});
