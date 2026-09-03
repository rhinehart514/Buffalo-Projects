import { createCapabilityRegistry } from "@buffalo/capability-runtime";
import type { ContractReference } from "@buffalo/module-contracts";
import {
  createSurfaceRuntime,
  type CompiledSurface,
  type GrantedProjectionPermission,
  type RendererDefinition,
  type SurfaceFailure,
} from "@buffalo/surface-runtime";

import {
  acceptInvitation,
  createCohort,
  createMeeting,
  exportCohortForSubject,
  getPrivateCohort,
  getPublicCohortProjection,
  inviteParticipant,
  requestSpace,
  updateCohort,
} from "@/cohorts/capabilities";
import { COHORTS_MODULE_MANIFEST } from "@/cohorts/manifest";
import { findPublishedEvent } from "@/events/capabilities";
import { EVENTS_MODULE_MANIFEST } from "@/events/module";
import type { PublishedEvent } from "@/events/pipeline";
import { findPublishedOpening } from "@/jobs/capabilities";
import { JOBS_MODULE_MANIFEST } from "@/jobs/module";
import { jobSlug } from "@/jobs/publicIndex";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
import {
  authorizeOrganizationCapability,
  findPublicOrganization,
  publishOrganizationProjection,
  updateOrganizationAuthoredFields,
} from "@/organizations/capabilities";
import type { OrganizationPublicProjectionV1 } from "@/organizations/contracts";
import { ORGANIZATIONS_MODULE_MANIFEST } from "@/organizations/manifest";
import {
  findPublishedSpace,
  publishSpace,
  requestSpaceUse,
  updateSpace,
} from "@/spaces/capabilities";
import { SPACES_MODULE_MANIFEST } from "@/spaces/manifest";
import {
  isEventObjectViewModel,
  projectEvent,
  renderEventObject,
  type EventObjectViewModel,
} from "@/surfaces/events";
import {
  isJobObjectViewModel,
  projectJobOpening,
  renderJobOpeningObject,
  type JobObjectViewModel,
} from "@/surfaces/jobs";
import {
  renderOrganizationObject,
  isOrganizationObjectViewModel,
  projectOrganization,
  type OrganizationObjectViewModel,
} from "@/surfaces/organizations";

export const BUFFALO_MODULE_MANIFESTS = Object.freeze([
  JOBS_MODULE_MANIFEST,
  EVENTS_MODULE_MANIFEST,
  ORGANIZATIONS_MODULE_MANIFEST,
  SPACES_MODULE_MANIFEST,
  COHORTS_MODULE_MANIFEST,
] as const);

export const BUFFALO_CAPABILITY_REGISTRY = createCapabilityRegistry(
  BUFFALO_MODULE_MANIFESTS,
);

const BUFFALO_RENDERERS = BUFFALO_MODULE_MANIFESTS.reduce<RendererDefinition[]>(
  (all, module) => [...all, ...module.renderers],
  [],
);

const BUFFALO_SURFACE_RUNTIME = createSurfaceRuntime(BUFFALO_RENDERERS);

/**
 * Manifest references are deliberately resolved here, in one auditable
 * composition root. A module descriptor can name an implementation without
 * turning that string into an unrestricted dynamic import.
 */
export const BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES: Readonly<
  Record<string, ContractReference>
> = Object.freeze({
  "jobs.find-opening": "jobs/capabilities#findPublishedOpening",
  "events.find": "events/capabilities#findPublishedEvent",
  "organizations.find-public":
    "organizations/capabilities#findPublicOrganization",
  "organizations.read-managed":
    "organizations/capabilities#authorizeOrganizationCapability",
  "organizations.maintain-authored-fields":
    "organizations/capabilities#updateOrganizationAuthoredFields",
  "organizations.publish":
    "organizations/capabilities#publishOrganizationProjection",
  "spaces.find": "spaces/capabilities#findPublishedSpace",
  "spaces.update": "spaces/capabilities#updateSpace",
  "spaces.publish": "spaces/capabilities#publishSpace",
  "spaces.request-use": "spaces/capabilities#requestSpaceUse",
  "cohorts.create": "cohorts/capabilities#createCohort",
  "cohorts.read-private": "cohorts/capabilities#getPrivateCohort",
  "cohorts.update": "cohorts/capabilities#updateCohort",
  "cohorts.invite": "cohorts/capabilities#inviteParticipant",
  "cohorts.accept-invitation": "cohorts/capabilities#acceptInvitation",
  "cohorts.create-meeting": "cohorts/capabilities#createMeeting",
  "cohorts.request-space": "cohorts/capabilities#requestSpace",
  "cohorts.find-public-summary":
    "cohorts/capabilities#getPublicCohortProjection",
  "cohorts.export": "cohorts/capabilities#exportCohortForSubject",
});

export const BUFFALO_CAPABILITY_IMPLEMENTATIONS: Readonly<
  Record<string, unknown>
> = Object.freeze({
  "jobs.find-opening": findPublishedOpening,
  "events.find": findPublishedEvent,
  "organizations.find-public": findPublicOrganization,
  "organizations.read-managed": authorizeOrganizationCapability,
  "organizations.maintain-authored-fields": updateOrganizationAuthoredFields,
  "organizations.publish": publishOrganizationProjection,
  "spaces.find": findPublishedSpace,
  "spaces.update": updateSpace,
  "spaces.publish": publishSpace,
  "spaces.request-use": requestSpaceUse,
  "cohorts.create": createCohort,
  "cohorts.read-private": getPrivateCohort,
  "cohorts.update": updateCohort,
  "cohorts.invite": inviteParticipant,
  "cohorts.accept-invitation": acceptInvitation,
  "cohorts.create-meeting": createMeeting,
  "cohorts.request-space": requestSpace,
  "cohorts.find-public-summary": getPublicCohortProjection,
  "cohorts.export": exportCohortForSubject,
} as const);

export const BUFFALO_RENDERER_IMPLEMENTATION_REFERENCES: Readonly<
  Record<string, ContractReference>
> = Object.freeze({
  "jobs.opening-object-renderer": "surfaces/jobs#renderJobOpeningObject",
  "events.event-object-renderer": "surfaces/events#renderEventObject",
  "organizations.organization-object-renderer":
    "surfaces/organizations#renderOrganizationObject",
});

export const BUFFALO_RENDERER_IMPLEMENTATIONS: Readonly<
  Record<string, unknown>
> = Object.freeze({
  "jobs.opening-object-renderer": renderJobOpeningObject,
  "events.event-object-renderer": renderEventObject,
  "organizations.organization-object-renderer": renderOrganizationObject,
} as const);

const AUTHORED_CAPABILITIES = Object.freeze({
  "jobs.find-opening": {
    implementation: "jobs/capabilities#findPublishedOpening",
    run: findPublishedOpening,
  },
  "events.find": {
    implementation: "events/capabilities#findPublishedEvent",
    run: findPublishedEvent,
  },
} as const);

const AUTHORED_RENDERERS = Object.freeze({
  "jobs.opening-object-renderer": {
    reference: "surfaces/jobs#renderJobOpeningObject",
    render: renderJobOpeningObject,
  },
  "events.event-object-renderer": {
    reference: "surfaces/events#renderEventObject",
    render: renderEventObject,
  },
  "organizations.organization-object-renderer": {
    reference: "surfaces/organizations#renderOrganizationObject",
    render: renderOrganizationObject,
  },
} as const);

/** Return configuration gaps without importing a manifest reference dynamically. */
export function buffaloCompositionIssues(): readonly string[] {
  const issues: string[] = [];
  for (const capability of BUFFALO_CAPABILITY_REGISTRY.discover()) {
    const implementationReference =
      BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES[capability.id];
    if (
      !implementationReference ||
      implementationReference !== capability.implementation ||
      !(capability.id in BUFFALO_CAPABILITY_IMPLEMENTATIONS)
    ) {
      issues.push(`Unresolved capability ${capability.id}`);
    }
  }
  for (const renderer of BUFFALO_SURFACE_RUNTIME.renderers) {
    const implementationReference =
      BUFFALO_RENDERER_IMPLEMENTATION_REFERENCES[renderer.id];
    if (
      !implementationReference ||
      implementationReference !== renderer.renderer ||
      !(renderer.id in BUFFALO_RENDERER_IMPLEMENTATIONS)
    ) {
      issues.push(`Unresolved renderer ${renderer.id}`);
    }
  }
  return Object.freeze(issues);
}

const compositionIssues = buffaloCompositionIssues();
if (compositionIssues.length > 0) {
  throw new Error(
    `Invalid Buffalo composition: ${compositionIssues.join(", ")}`,
  );
}

function publicPermission(subject: string): GrantedProjectionPermission {
  return Object.freeze({
    status: "granted",
    purpose: "Render a record admitted by its public publication boundary",
    subject,
  });
}

function unauthorized(recordType: string): SurfaceFailure {
  return {
    ok: false,
    code: "missing_permission",
    message: `${recordType} was not admitted by its public publication boundary.`,
  };
}

export type CompiledJobObjectSurface =
  | {
      readonly ok: true;
      readonly surface: CompiledSurface;
      readonly view: JobObjectViewModel;
    }
  | SurfaceFailure;

export type CompiledEventObjectSurface =
  | {
      readonly ok: true;
      readonly surface: CompiledSurface;
      readonly view: EventObjectViewModel;
    }
  | SurfaceFailure;

export type CompiledOrganizationObjectSurface =
  | {
      readonly ok: true;
      readonly surface: CompiledSurface;
      readonly view: OrganizationObjectViewModel;
    }
  | SurfaceFailure;

type CompiledProjection =
  | { readonly ok: true; readonly surface: CompiledSurface }
  | SurfaceFailure;

function compilePublishedJobSurface(job: PublishedJob): CompiledProjection {
  const slug = jobSlug(job);
  const admission = findPublishedOpening({ slug });
  if (!admission.found) {
    return unauthorized("jobs.opening");
  }
  const result = BUFFALO_SURFACE_RUNTIME.compile(
    projectJobOpening(
      admission.opening,
      publicPermission(`jobs.public-index:${slug}`),
    ),
  );
  if (!result.ok) {
    return result;
  }
  return { ok: true, surface: result.value };
}

export function compilePublishedJobObject(
  job: PublishedJob,
): CompiledJobObjectSurface {
  const result = compilePublishedJobSurface(job);
  if (!result.ok) {
    return result;
  }
  const registration = AUTHORED_RENDERERS["jobs.opening-object-renderer"];
  if (
    result.surface.renderer.id !== "jobs.opening-object-renderer" ||
    result.surface.renderer.reference !== registration.reference
  ) {
    return {
      ok: false,
      code: "no_compatible_renderer",
      message: "The Jobs Object surface selected an incompatible renderer.",
    };
  }
  const view = registration.render(result.surface);
  return isJobObjectViewModel(view)
    ? { ok: true, surface: result.surface, view }
    : {
        ok: false,
        code: "no_compatible_renderer",
        message: "The Jobs Object renderer returned an incompatible view.",
      };
}

function compilePublishedEventSurface(
  event: PublishedEvent,
): CompiledProjection {
  const admission = findPublishedEvent({ id: event.id });
  if (!admission) {
    return unauthorized("events.event");
  }
  const result = BUFFALO_SURFACE_RUNTIME.compile(
    projectEvent(
      admission,
      publicPermission(`events.public-index:${admission.id}`),
    ),
  );
  if (!result.ok) {
    return result;
  }
  return { ok: true, surface: result.value };
}

export function compilePublishedEventObject(
  event: PublishedEvent,
): CompiledEventObjectSurface {
  const result = compilePublishedEventSurface(event);
  if (!result.ok) {
    return result;
  }
  const registration = AUTHORED_RENDERERS["events.event-object-renderer"];
  if (
    result.surface.renderer.id !== "events.event-object-renderer" ||
    result.surface.renderer.reference !== registration.reference
  ) {
    return {
      ok: false,
      code: "no_compatible_renderer",
      message: "The Events Object surface selected an incompatible renderer.",
    };
  }
  const view = registration.render(result.surface);
  return isEventObjectViewModel(view)
    ? { ok: true, surface: result.surface, view }
    : {
        ok: false,
        code: "no_compatible_renderer",
        message: "The Events Object renderer returned an incompatible view.",
      };
}

/** Compile an already-admitted public Organization projection into Object. */
export function compileOrganizationObject(
  projection: OrganizationPublicProjectionV1,
): CompiledOrganizationObjectSurface {
  const result = BUFFALO_SURFACE_RUNTIME.compile(
    projectOrganization(
      projection,
      publicPermission(
        `organizations.public-index:${projection.organization.slug}`,
      ),
    ),
  );
  if (!result.ok) {
    return result;
  }
  const surface = result.value;
  const registration =
    AUTHORED_RENDERERS["organizations.organization-object-renderer"];
  if (
    surface.renderer.id !== "organizations.organization-object-renderer" ||
    surface.renderer.reference !== registration.reference
  ) {
    return {
      ok: false,
      code: "no_compatible_renderer",
      message:
        "The Organizations Object surface selected an incompatible renderer.",
    };
  }
  const view = registration.render(surface);
  return isOrganizationObjectViewModel(view)
    ? { ok: true, surface, view }
    : {
        ok: false,
        code: "no_compatible_renderer",
        message:
          "The Organizations Object renderer returned an incompatible view.",
      };
}

export interface ComposedJobObject {
  readonly record: PublishedJob;
  readonly surface: CompiledSurface;
  readonly view: JobObjectViewModel;
}

export interface ComposedEventObject {
  readonly record: PublishedEvent;
  readonly surface: CompiledSurface;
  readonly view: EventObjectViewModel;
}

export interface ComposedOrganizationObject {
  readonly projection: OrganizationPublicProjectionV1;
  readonly surface: CompiledSurface;
  readonly view: OrganizationObjectViewModel;
}

/** Resolve a public Organization and compile its authored Object surface. */
export async function findComposedOrganization(
  idOrSlug: string,
): Promise<ComposedOrganizationObject | null> {
  const found = await findPublicOrganization({ idOrSlug });
  if (!found.found) {
    return null;
  }
  const compiled = compileOrganizationObject(found.projection);
  if (!compiled.ok) {
    throw new Error(
      `Public Organization failed composition: ${compiled.message}`,
    );
  }
  return {
    projection: found.projection,
    surface: compiled.surface,
    view: compiled.view,
  };
}

/** Resolve the registered capability and compile its authored Object surface. */
export function findComposedJob(slug: string): ComposedJobObject | null {
  const found = AUTHORED_CAPABILITIES["jobs.find-opening"].run({ slug });
  if (!found.found) {
    return null;
  }
  const compiled = compilePublishedJobObject(found.opening);
  if (!compiled.ok) {
    throw new Error(`Published Job failed composition: ${compiled.message}`);
  }
  return {
    record: found.opening,
    surface: compiled.surface,
    view: compiled.view,
  };
}

/** Resolve the registered capability and compile its authored Object surface. */
export function findComposedEvent(id: string): ComposedEventObject | null {
  const event = AUTHORED_CAPABILITIES["events.find"].run({ id });
  if (!event) {
    return null;
  }
  const compiled = compilePublishedEventObject(event);
  if (!compiled.ok) {
    throw new Error(`Published Event failed composition: ${compiled.message}`);
  }
  return { record: event, surface: compiled.surface, view: compiled.view };
}
