import { projectPath } from "./paths";
import type { CoOwnedProject } from "./readContract";
import { coOwnedRowId } from "./tableModel";

import { gridIdOf, type ImportState } from "@/projectImport/model";

/** What of the person's own read says where a stored project opens. */
export interface LegacyProjectRead {
  readonly state: Pick<ImportState, "workProjectIds"> | null;
  readonly coOwned?: readonly Pick<CoOwnedProject, "projectId">[];
}

/**
 * Where a stored Work Project opens now: the page of the Grid entry it was
 * tied to, or, for a project someone else started and the person co-owns,
 * its co-owned page. With neither there is no page to open, so this is null.
 */
export function legacyProjectPath(
  workProjectId: string,
  read: LegacyProjectRead | null,
): string | null {
  const gridId = read?.state ? gridIdOf(read.state, workProjectId) : undefined;
  if (gridId) {
    return projectPath({ id: gridId });
  }
  return read?.coOwned?.some((project) => project.projectId === workProjectId)
    ? projectPath({ id: coOwnedRowId(workProjectId) })
    : null;
}
