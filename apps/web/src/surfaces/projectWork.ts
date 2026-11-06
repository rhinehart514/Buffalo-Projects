import type { CompiledSurface } from "@buffalo/surface-runtime";

import {
  projectWorkProjectionDataSchema,
  type ProjectWorkEntry,
  type ProjectWorkProject,
  type ProjectWorkSibling,
} from "@/queries/projectWorkContract";

export interface ProjectWorkViewModel {
  readonly kind: "project-work";
  readonly project: ProjectWorkProject;
  readonly entries: readonly ProjectWorkEntry[];
  readonly siblings: readonly ProjectWorkSibling[];
  readonly authorityLabel: string;
  readonly observedAt: string;
}

/** Authored Work representation. It can only consume compiled projection data. */
export function renderProjectWork(
  surface: CompiledSurface,
): ProjectWorkViewModel | null {
  const parsed = projectWorkProjectionDataSchema.safeParse(
    surface.projection.data,
  );
  if (!parsed.success) {
    return null;
  }
  return Object.freeze({
    kind: "project-work",
    ...parsed.data,
    authorityLabel: surface.slots.authority.label,
    observedAt: surface.slots.observation.observedAt,
  });
}

export function isProjectWorkViewModel(
  value: ProjectWorkViewModel | null,
): value is ProjectWorkViewModel {
  return value?.kind === "project-work";
}
