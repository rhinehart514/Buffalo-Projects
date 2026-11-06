import {
  createCapabilityRegistry,
  type CapabilityDescriptor,
} from "@buffalo/capability-runtime";

import { EVENTS_MODULE_MANIFEST } from "@/events/module";
import type { ProjectFieldCapabilityCatalog } from "@/intelligence/projectField/candidates";
import { JOBS_MODULE_MANIFEST } from "@/jobs/module";

const PROJECT_FIELD_CAPABILITY_REGISTRY = createCapabilityRegistry([
  JOBS_MODULE_MANIFEST,
  EVENTS_MODULE_MANIFEST,
]);

function isProjectFieldDescriptor(
  descriptor: CapabilityDescriptor,
): descriptor is CapabilityDescriptor & {
  readonly moduleId: "jobs" | "events";
} {
  return descriptor.moduleId === "jobs" || descriptor.moduleId === "events";
}

/**
 * Compose the capability catalog available to the public Project Field read
 * path. The registry remains the authority; candidates receive only a
 * presentation-safe description of registered, permission-free read
 * capability. No implementation reference is exposed to the model or UI.
 */
export function getProjectFieldCapabilityCatalog(): ProjectFieldCapabilityCatalog {
  const catalog = PROJECT_FIELD_CAPABILITY_REGISTRY.discover({
    moduleIds: ["jobs", "events"],
    grantedPermissions: [],
  })
    .filter(
      (
        descriptor,
      ): descriptor is CapabilityDescriptor & {
        readonly moduleId: "jobs" | "events";
      } =>
        isProjectFieldDescriptor(descriptor) &&
        descriptor.recordIds.some(
          (recordId) =>
            recordId === "jobs.opening" || recordId === "events.event",
        ),
    )
    .map((descriptor) =>
      Object.freeze({
        moduleId: descriptor.moduleId,
        recordTypes: Object.freeze(
          descriptor.recordIds.filter(
            (recordId): recordId is "jobs.opening" | "events.event" =>
              recordId === "jobs.opening" || recordId === "events.event",
          ),
        ),
        capability: Object.freeze({
          id: descriptor.id,
          kind: "inspect" as const,
          label: descriptor.description,
          effect: "read" as const,
        }),
      }),
    )
    .sort(
      (left, right) =>
        left.moduleId.localeCompare(right.moduleId) ||
        left.capability.id.localeCompare(right.capability.id),
    );

  return Object.freeze(catalog);
}
