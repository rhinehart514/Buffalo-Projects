import { projectPath } from "./paths";
import { WORK_ROW } from "./tableModel";

import { gridIdOf, type ImportState } from "@/projectImport/model";

/**
 * Where a stored Work Project opens now: the page of the Grid entry it is
 * tied to while that entry is there, else its own page on the board. Null
 * when it is none of the person's projects.
 */
export function legacyProjectPath(
  workProjectId: string,
  state:
    | (Pick<ImportState, "workProjectIds"> & {
        readonly projects: readonly { readonly fullName: string }[];
        readonly linked?: readonly { readonly fullName: string }[];
      })
    | null,
  own: readonly { readonly id: string }[] = [],
): string | null {
  const gridId = state ? gridIdOf(state, workProjectId) : undefined;
  const entry =
    gridId && state
      ? [...state.projects, ...(state.linked ?? [])].some(
          (item) => item.fullName === gridId,
        )
      : false;
  if (gridId && entry) {
    return projectPath({ id: gridId });
  }
  return own.some((project) => project.id === workProjectId)
    ? projectPath({ id: `${WORK_ROW}${workProjectId}` })
    : null;
}
