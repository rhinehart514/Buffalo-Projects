import { createCapabilityRegistry } from "@buffalo/capability-runtime";
import {
  createSurfaceRuntime,
  type CompiledSurface,
  type GrantedProjectionPermission,
  type RendererDefinition,
  type SurfaceFailure,
} from "@buffalo/surface-runtime";

import { findPublishedEvent } from "@/events/capabilities";
import { EVENTS_MODULE_MANIFEST } from "@/events/module";
import type { PublishedEvent } from "@/events/pipeline";
import { findPublishedOpening } from "@/jobs/capabilities";
import { JOBS_MODULE_MANIFEST } from "@/jobs/module";
import { jobSlug } from "@/jobs/publicIndex";
import type { PublishedJob } from "@/jobs/publishedSnapshot";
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

export const BUFFALO_MODULE_MANIFESTS = Object.freeze([
  JOBS_MODULE_MANIFEST,
  EVENTS_MODULE_MANIFEST,
] as const);

export const BUFFALO_CAPABILITY_REGISTRY = createCapabilityRegistry(
  BUFFALO_MODULE_MANIFESTS,
);

const BUFFALO_RENDERERS = BUFFALO_MODULE_MANIFESTS.reduce<RendererDefinition[]>(
  (all, module) => [...all, ...module.renderers],
  [],
);

const BUFFALO_SURFACE_RUNTIME = createSurfaceRuntime(BUFFALO_RENDERERS);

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
} as const);

/** Return configuration gaps without importing a manifest reference dynamically. */
export function buffaloCompositionIssues(): readonly string[] {
  const issues: string[] = [];
  for (const capability of BUFFALO_CAPABILITY_REGISTRY.discover()) {
    const authored =
      AUTHORED_CAPABILITIES[
        capability.id as keyof typeof AUTHORED_CAPABILITIES
      ];
    if (!authored || authored.implementation !== capability.implementation) {
      issues.push(`Unresolved capability ${capability.id}`);
    }
  }
  for (const renderer of BUFFALO_SURFACE_RUNTIME.renderers) {
    const authored =
      AUTHORED_RENDERERS[renderer.id as keyof typeof AUTHORED_RENDERERS];
    if (!authored || authored.reference !== renderer.renderer) {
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
