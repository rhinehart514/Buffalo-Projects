import { projectPath } from "./paths";

import { gridIdOf, type ImportState } from "@/projectImport/model";

/**
 * Where a stored Work Project opens now: the page of the Grid entry it was
 * tied to. With no entry tied there is no page to open, so this is null.
 */
export function legacyProjectPath(
  workProjectId: string,
  state: Pick<ImportState, "workProjectIds"> | null,
): string | null {
  const gridId = state ? gridIdOf(state, workProjectId) : undefined;
  return gridId ? projectPath({ id: gridId }) : null;
}
