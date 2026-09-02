import {
  projectPrivacySchema,
  workEntrySourceSchema,
  workEntryVisibilitySchema,
} from "@buffalo/schema";
import type { CompiledSurface } from "@buffalo/surface-runtime";
import { z } from "zod";

import type {
  ProjectWorkEntry,
  ProjectWorkProject,
  ProjectWorkSibling,
} from "@/queries/yourWork";

export interface ProjectWorkViewModel {
  readonly kind: "project-work";
  readonly project: ProjectWorkProject;
  readonly entries: readonly ProjectWorkEntry[];
  readonly siblings: readonly ProjectWorkSibling[];
  readonly authorityLabel: string;
  readonly observedAt: string;
}

const nullableString = z.string().nullable();
const projectWorkProjectionDataSchema = z.object({
  project: z.object({
    id: z.string(),
    ownerId: z.string(),
    title: z.string(),
    description: z.string(),
    slug: nullableString,
    privacy: projectPrivacySchema,
    access: z.enum(["owner", "co_owner", "collaborator"]),
    canEdit: z.boolean(),
    order: z.number(),
    projectUrl: nullableString,
    githubRepoUrl: nullableString,
    coverImageUrl: nullableString,
    currentAsk: nullableString,
    proofStatements: z.array(z.string()),
    metricLabel: nullableString,
    metricValue: nullableString,
    lastActiveAt: z.string(),
  }) satisfies z.ZodType<ProjectWorkProject>,
  entries: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      source: workEntrySourceSchema,
      visibility: workEntryVisibilitySchema,
      occurredAt: z.string(),
      evidenceLinks: z.array(z.string()),
      githubMessage: nullableString,
    }) satisfies z.ZodType<ProjectWorkEntry>,
  ),
  siblings: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      order: z.number(),
    }) satisfies z.ZodType<ProjectWorkSibling>,
  ),
});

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
