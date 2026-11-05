import { createCapabilityRegistry } from "@buffalo/capability-runtime";
import {
  createSurfaceRuntime,
  type CompiledSurface,
  type SurfaceFailure,
  type SurfaceProjectionInput,
} from "@buffalo/surface-runtime";

import {
  PRIVATE_PROJECTS_MODULE_MANIFEST,
  readAuthorizedProject,
} from "@/projects/privateWorkModule";
import {
  compileProjectWorkProjection,
  type ProjectWorkProjection,
} from "@/queries/yourWork";
import {
  isProjectWorkViewModel,
  renderProjectWork,
  type ProjectWorkViewModel,
} from "@/surfaces/projectWork";
import type { Project } from "@/domain/projectContract";
import type { WorkEntry } from "@buffalo/schema";

const CAPABILITY_REGISTRY = createCapabilityRegistry([
  PRIVATE_PROJECTS_MODULE_MANIFEST,
]);
const SURFACE_RUNTIME = createSurfaceRuntime(
  PRIVATE_PROJECTS_MODULE_MANIFEST.renderers,
);

const AUTHORED_CAPABILITY = {
  implementation: "projects/privateWorkModule#readAuthorizedProject",
  run: readAuthorizedProject,
} as const;

const AUTHORED_RENDERER = {
  reference: "surfaces/projectWork#renderProjectWork",
  render: renderProjectWork,
} as const;

export function privateWorkCompositionIssues(): readonly string[] {
  const issues: string[] = [];
  const [capability] = CAPABILITY_REGISTRY.discover({
    moduleIds: ["projects"],
  });
  if (
    !capability ||
    capability.implementation !== AUTHORED_CAPABILITY.implementation
  ) {
    issues.push("Unresolved capability projects.read-authorized");
  }
  const [renderer] = SURFACE_RUNTIME.renderers;
  if (!renderer || renderer.renderer !== AUTHORED_RENDERER.reference) {
    issues.push("Unresolved renderer projects.project-work-renderer");
  }
  return Object.freeze(issues);
}

const compositionIssues = privateWorkCompositionIssues();
if (compositionIssues.length > 0) {
  throw new Error(
    `Invalid private Work composition: ${compositionIssues.join(", ")}`,
  );
}

export interface CompilePrivateProjectWorkInput {
  readonly viewerId: string;
  readonly project: Project;
  readonly projects: readonly Project[];
  readonly entries: readonly WorkEntry[];
  readonly generatedAt?: string;
}

export type CompiledPrivateProjectWork =
  | {
      readonly ok: true;
      readonly projection: ProjectWorkProjection;
      readonly surface: CompiledSurface;
      readonly view: ProjectWorkViewModel;
    }
  | SurfaceFailure;

function surfaceInput(
  projection: ProjectWorkProjection,
): SurfaceProjectionInput {
  const project = projection.data.project;
  return {
    id: project.id,
    recordType: "projects.project",
    state: projection.data.entries.length > 0 ? "return" : "first_use",
    allowedSurfaces: ["work"],
    minimumSurface: "work",
    source: {
      id: `project:${project.id}`,
      label: "Project record",
      url: `https://buffaloprojects.com/app/${encodeURIComponent(project.id)}`,
    },
    observation: { observedAt: project.lastActiveAt },
    uncertainty: {
      level: "owner-authored",
      note: "This view reflects the current owner-controlled Project record.",
    },
    authority: {
      kind: "project_owner",
      id: project.ownerId,
      label:
        project.access === "owner"
          ? "Project Owner"
          : project.access === "co_owner"
            ? "Project co-owner"
            : "Project collaborator",
    },
    nextAction: {
      id: "continue-project",
      label: project.canEdit ? "Continue Project" : "Read Project",
      href: `/app/${project.id}`,
    },
    permission: {
      status: "granted",
      purpose:
        "Render an authenticated Project read already admitted by the owner API",
      subject: project.id,
    },
    data: {
      project: { ...projection.data.project },
      entries: projection.data.entries.map((entry) => ({ ...entry })),
      siblings: projection.data.siblings.map((sibling) => ({ ...sibling })),
    },
  };
}

/** Static application root: module read -> projection -> authored Work surface. */
export function compilePrivateProjectWork(
  input: CompilePrivateProjectWorkInput,
): CompiledPrivateProjectWork {
  const authorized = AUTHORED_CAPABILITY.run({
    viewerId: input.viewerId,
    project: input.project,
  });
  if (!authorized) {
    return {
      ok: false,
      code: "missing_permission",
      message: "The viewer has no explicit relationship to this Project.",
    };
  }
  const projection = compileProjectWorkProjection({
    authorized: {
      access: authorized.access,
      canEdit: authorized.canEdit,
      project: {
        id: authorized.project.id,
        ownerId: authorized.project.builderId,
        title: authorized.project.title,
        description: authorized.project.description ?? "",
        slug: authorized.project.slug ?? null,
        privacy: authorized.project.privacy,
        order: authorized.project.order ?? 0,
        projectUrl: authorized.project.projectUrl ?? null,
        githubRepoUrl: authorized.project.githubRepoUrl ?? null,
        coverImageUrl: authorized.project.coverImageUrl ?? null,
        currentAsk: authorized.project.currentAsk ?? null,
        proofStatements:
          authorized.project.proofStatements?.filter(Boolean) ?? [],
        metricLabel: authorized.project.metricLabel ?? null,
        metricValue: authorized.project.metricValue ?? null,
        lastActiveAt: authorized.project.lastActiveAt,
      },
    },
    entries: input.entries.map((entry) => ({
      id: entry.id,
      projectId: entry.projectId ?? null,
      title: entry.title,
      source: entry.source,
      visibility: entry.visibility,
      occurredAt: entry.occurredAt,
      evidenceLinks: entry.evidenceLinks ?? [],
      githubMessage: entry.githubData?.message ?? null,
    })),
    siblingProjects: input.projects.map((project) => ({
      id: project.id,
      title: project.title,
      order: project.order ?? 0,
    })),
    generatedAt: input.generatedAt,
  });
  const compiled = SURFACE_RUNTIME.compile(surfaceInput(projection));
  if (!compiled.ok) {
    return compiled;
  }
  const view = AUTHORED_RENDERER.render(compiled.value);
  if (!isProjectWorkViewModel(view)) {
    return {
      ok: false,
      code: "no_compatible_renderer",
      message: "The private Project renderer returned an incompatible view.",
    };
  }
  return { ok: true, projection, surface: compiled.value, view };
}

export type PrivateWorkIndex =
  | { readonly kind: "empty"; readonly projects: readonly [] }
  | {
      readonly kind: "projects";
      readonly projects: readonly ProjectWorkViewModel[];
    };

/** `/app` composes Project-scoped views; it does not invent owner-wide scope. */
export function composePrivateWorkIndex(
  input: Omit<CompilePrivateProjectWorkInput, "project">,
): PrivateWorkIndex {
  if (input.projects.length === 0) {
    return { kind: "empty", projects: [] };
  }
  const projects = input.projects.flatMap((project) => {
    const compiled = compilePrivateProjectWork({ ...input, project });
    return compiled.ok ? [compiled.view] : [];
  });
  return { kind: "projects", projects };
}
