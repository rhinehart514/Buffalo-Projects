import type { ProjectRow } from "./tableModel";

/** Where one project opens. */
export function projectPath(row: Pick<ProjectRow, "id">): string {
  return `/app/project/${row.id}`;
}

/** The row id of a project the person co-owns but did not start. */
export function coOwnedRowId(workProjectId: string): string {
  return `co-owned/${workProjectId}`;
}

/** The name a project's picture travels under between the table and its page. */
export function pictureMorph(row: Pick<ProjectRow, "id">): string {
  return `pic-${row.id.replace(/[^a-z0-9]/gi, "-")}`;
}
