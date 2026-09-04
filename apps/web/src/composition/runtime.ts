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
const AUTHORED_CAPABILITIES = Object.freeze({
  "jobs.find-opening": {
    implementation: "jobs/capabilities#findPublishedOpening",
    run: findPublishedOpening,
  },
  "events.find": {
    implementation: "events/capabilities#findPublishedEvent",
    run: findPublishedEvent,
  },
  "organizations.find-public": {
    implementation: "organizations/capabilities#findPublicOrganization",
    run: findPublicOrganization,
  },
  "organizations.read-managed": {
    implementation:
      "organizations/capabilities#authorizeOrganizationCapability",
    run: authorizeOrganizationCapability,
  },
  "organizations.maintain-authored-fields": {
    implementation:
      "organizations/capabilities#updateOrganizationAuthoredFields",
    run: updateOrganizationAuthoredFields,
  },
  "organizations.publish": {
    implementation: "organizations/capabilities#publishOrganizationProjection",
    run: publishOrganizationProjection,
  },
  "spaces.find": {
    implementation: "spaces/capabilities#findPublishedSpace",
    run: findPublishedSpace,
  },
  "spaces.update": {
    implementation: "spaces/capabilities#updateSpace",
    run: updateSpace,
  },
  "spaces.publish": {
    implementation: "spaces/capabilities#publishSpace",
    run: publishSpace,
  },
  "spaces.request-use": {
    implementation: "spaces/capabilities#requestSpaceUse",
    run: requestSpaceUse,
  },
  "cohorts.create": {
    implementation: "cohorts/capabilities#createCohort",
    run: createCohort,
  },
  "cohorts.read-private": {
    implementation: "cohorts/capabilities#getPrivateCohort",
    run: getPrivateCohort,
  },
  "cohorts.update": {
    implementation: "cohorts/capabilities#updateCohort",
    run: updateCohort,
  },
  "cohorts.invite": {
    implementation: "cohorts/capabilities#inviteParticipant",
    run: inviteParticipant,
  },
  "cohorts.accept-invitation": {
    implementation: "cohorts/capabilities#acceptInvitation",
    run: acceptInvitation,
  },
  "cohorts.create-meeting": {
    implementation: "cohorts/capabilities#createMeeting",
    run: createMeeting,
  },
  "cohorts.request-space": {
    implementation: "cohorts/capabilities#requestSpace",
    run: requestSpace,
  },
  "cohorts.find-public-summary": {
    implementation: "cohorts/capabilities#getPublicCohortProjection",
    run: getPublicCohortProjection,
  },
  "cohorts.export": {
    implementation: "cohorts/capabilities#exportCohortForSubject",
    run: exportCohortForSubject,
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

type CapabilityBinding =
  (typeof AUTHORED_CAPABILITIES)[keyof typeof AUTHORED_CAPABILITIES];
type RendererBinding =
  (typeof AUTHORED_RENDERERS)[keyof typeof AUTHORED_RENDERERS];

export const BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES: Readonly<
  Record<string, ContractReference>
> = Object.freeze(
  Object.fromEntries(
    Object.entries(AUTHORED_CAPABILITIES).map(([id, binding]) => [
      id,
      binding.implementation,
    ]),
  ),
);
export const BUFFALO_CAPABILITY_IMPLEMENTATIONS: Readonly<
  Record<string, CapabilityBinding["run"]>
> = Object.freeze(
  Object.fromEntries(
    Object.entries(AUTHORED_CAPABILITIES).map(([id, binding]) => [
      id,
      binding.run,
    ]),
  ),
);
export const BUFFALO_RENDERER_IMPLEMENTATION_REFERENCES: Readonly<
  Record<string, ContractReference>
> = Object.freeze(
  Object.fromEntries(
    Object.entries(AUTHORED_RENDERERS).map(([id, binding]) => [
      id,
      binding.reference,
    ]),
  ),
);
export const BUFFALO_RENDERER_IMPLEMENTATIONS: Readonly<
  Record<string, RendererBinding["render"]>
> = Object.freeze(
  Object.fromEntries(
    Object.entries(AUTHORED_RENDERERS).map(([id, binding]) => [
      id,
      binding.render,
    ]),
  ),
);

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

interface AuthoredRenderer<View> {
  readonly id: string;
  readonly reference: string;
  readonly render: (surface: CompiledSurface) => View;
  readonly accepts: (view: View) => boolean;
  readonly recordLabel: string;
}

type RenderedSurface<View> =
  | {
      readonly ok: true;
      readonly surface: CompiledSurface;
      readonly view: View;
    }
  | SurfaceFailure;

/** Select, invoke, and validate an authored renderer through one typed seam. */
function renderAuthoredSurface<View>(
  surface: CompiledSurface,
  renderer: AuthoredRenderer<View>,
): RenderedSurface<View> {
  if (
    surface.renderer.id !== renderer.id ||
    surface.renderer.reference !== renderer.reference
  ) {
    return {
      ok: false,
      code: "no_compatible_renderer",
      message: `${renderer.recordLabel} selected an incompatible renderer.`,
    };
  }
  const view = renderer.render(surface);
  if (!renderer.accepts(view)) {
    return {
      ok: false,
      code: "no_compatible_renderer",
      message: `${renderer.recordLabel} renderer returned an incompatible view.`,
    };
  }
  return { ok: true, surface, view };
}

const JOB_OBJECT_RENDERER: AuthoredRenderer<JobObjectViewModel> = {
  id: "jobs.opening-object-renderer",
  reference: AUTHORED_RENDERERS["jobs.opening-object-renderer"].reference,
  render: AUTHORED_RENDERERS["jobs.opening-object-renderer"].render,
  accepts: isJobObjectViewModel,
  recordLabel: "The Jobs Object surface",
};

const EVENT_OBJECT_RENDERER: AuthoredRenderer<EventObjectViewModel> = {
  id: "events.event-object-renderer",
  reference: AUTHORED_RENDERERS["events.event-object-renderer"].reference,
  render: AUTHORED_RENDERERS["events.event-object-renderer"].render,
  accepts: isEventObjectViewModel,
  recordLabel: "The Events Object surface",
};

const ORGANIZATION_OBJECT_RENDERER: AuthoredRenderer<OrganizationObjectViewModel> =
  {
    id: "organizations.organization-object-renderer",
    reference:
      AUTHORED_RENDERERS["organizations.organization-object-renderer"]
        .reference,
    render:
      AUTHORED_RENDERERS["organizations.organization-object-renderer"].render,
    accepts: isOrganizationObjectViewModel,
    recordLabel: "The Organizations Object surface",
  };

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
  return renderAuthoredSurface(result.surface, JOB_OBJECT_RENDERER);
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
  return renderAuthoredSurface(result.surface, EVENT_OBJECT_RENDERER);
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
  return renderAuthoredSurface(result.value, ORGANIZATION_OBJECT_RENDERER);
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
