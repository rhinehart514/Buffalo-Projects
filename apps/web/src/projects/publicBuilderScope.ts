import { isProjectVisibleOnBuilderPage } from "./repository";
import { isProjectPubliclyVisible } from "./visibility";

import type { Project } from "@/domain/projectContract";

export function visibleBuilderProjects(
  builderId: string,
  projects: readonly Project[],
  token?: string,
): Project[] {
  return projects.filter(
    (project) =>
      isProjectPubliclyVisible(project, token) &&
      isProjectVisibleOnBuilderPage(project, builderId),
  );
}

export function hasVisibleProjectScope(
  projectId: string | undefined,
  visibleProjectIds: ReadonlySet<string>,
): boolean {
  return !projectId || visibleProjectIds.has(projectId);
}
