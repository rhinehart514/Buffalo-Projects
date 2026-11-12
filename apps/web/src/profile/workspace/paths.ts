import type { ProjectRow } from "./tableModel";

/** Where one project opens. */
export function projectPath(row: Pick<ProjectRow, "id">): string {
  return `/app/project/${row.id}`;
}

/** The name a project's picture travels under between the table and its page. */
export function pictureMorph(row: Pick<ProjectRow, "id">): string {
  return `pic-${row.id.replace(/[^a-z0-9]/gi, "-")}`;
}
