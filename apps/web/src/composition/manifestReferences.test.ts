import {
  authorizeOrganizationCapability,
  findPublicOrganization,
  publishOrganizationProjection,
  updateOrganizationAuthoredFields,
} from "@/organizations/capabilities";

import { BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES } from "./capabilityReferences";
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
import { parseOrganizationRecord } from "@/organizations/contracts";
import {
  canEditOrganization,
  canPublishOrganization,
  canReadOrganization,
  isPublicOrganization,
  authorizeOrganizationOperation,
} from "@/organizations/policy";
import { FirestoreOrganizationRepository } from "@/organizations/repository";
import { renderEventObject } from "@/surfaces/events";
import { renderJobOpeningObject } from "@/surfaces/jobs";

import {
  BUFFALO_CAPABILITY_REGISTRY,
  BUFFALO_MODULE_MANIFESTS,
  BUFFALO_RENDERER_IMPLEMENTATION_REFERENCES,
  BUFFALO_RENDERER_IMPLEMENTATIONS,
} from "./runtime";

const BUFFALO_CAPABILITY_IMPLEMENTATIONS = {
  "jobs.find-opening": findPublishedOpening,
  "events.find": findPublishedEvent,
  "organizations.find-public": findPublicOrganization,
  "organizations.read-managed": authorizeOrganizationCapability,
  "organizations.maintain-authored-fields": updateOrganizationAuthoredFields,
  "organizations.publish": publishOrganizationProjection,
};

function referencesToRuntimeValues(
  references: Readonly<Record<string, string>>,
  implementations: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> {
  return Object.freeze(
    Object.fromEntries(
      Object.entries(references).map(([id, reference]) => [
        reference,
        implementations[id],
      ]),
    ),
  );
}

const RUNTIME_REFERENCES: Readonly<Record<string, unknown>> = Object.freeze({
  ...referencesToRuntimeValues(
    BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES,
    BUFFALO_CAPABILITY_IMPLEMENTATIONS,
  ),
  ...referencesToRuntimeValues(
    BUFFALO_RENDERER_IMPLEMENTATION_REFERENCES,
    BUFFALO_RENDERER_IMPLEMENTATIONS,
  ),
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
  "organizations/repository#FirestoreOrganizationRepository":
    FirestoreOrganizationRepository,
  "organizations/repository#listSourceConnections":
    FirestoreOrganizationRepository.prototype.listSourceConnections,
  "organizations/repository#listRevisions":
    FirestoreOrganizationRepository.prototype.listRevisions,
  "organizations/contracts#parseOrganizationRecord": parseOrganizationRecord,
  "organizations/policy#authorizeOrganizationOperation":
    authorizeOrganizationOperation,
  "organizations/policy#canReadOrganization": canReadOrganization,
  "organizations/policy#canEditOrganization": canEditOrganization,
  "organizations/policy#canPublishOrganization": canPublishOrganization,
  "organizations/policy#isPublicOrganization": isPublicOrganization,
});

const TYPE_REFERENCES = new Set([
  "jobs/types#JobPosting",
  "jobs/capabilities#FindOpeningInput",
  "jobs/capabilities#FindOpeningResult",
  "data/buffalo-events#EventSourceRecord",
  "events/pipeline#PublishedEvent",
  "events/capabilities#FindPublishedEventInput",
  "organizations/contracts#OrganizationRecordV1",
  "organizations/contracts#OrganizationSourceConnectionV1",
  "organizations/contracts#OrganizationUpdateInputV1",
  "organizations/contracts#OrganizationPublicProjectionV1",
  "organizations/capabilities#FindOrganizationInput",
  "organizations/capabilities#FindOrganizationResult",
  "organizations/capabilities#ManagedOrganizationRead",
  "organizations/capabilities#OrganizationMutationResult",
  "organizations/policy#OrganizationAuthorizationRequest",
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
  it("binds every registered capability and renderer to a static implementation", () => {
    for (const capability of BUFFALO_CAPABILITY_REGISTRY.discover()) {
      expect(BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES[capability.id]).toBe(
        capability.implementation,
      );
      expect(
        Object.hasOwn(BUFFALO_CAPABILITY_IMPLEMENTATIONS, capability.id),
      ).toBe(true);
    }
    for (const renderer of BUFFALO_MODULE_MANIFESTS.flatMap(
      ({ renderers }) => renderers,
    )) {
      expect(BUFFALO_RENDERER_IMPLEMENTATION_REFERENCES[renderer.id]).toBe(
        renderer.renderer,
      );
      expect(BUFFALO_RENDERER_IMPLEMENTATIONS[renderer.id]).toBeDefined();
    }
  });

  it("keeps every reference attached to a static runtime or type owner", () => {
    const unresolved = manifestReferences().filter(
      (reference) =>
        !(reference in RUNTIME_REFERENCES) && !TYPE_REFERENCES.has(reference),
    );

    expect(unresolved).toEqual([]);
  });
});
