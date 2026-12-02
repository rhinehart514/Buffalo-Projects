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

/** An event opens on This week, on a sheet over the days. */
export function eventHref(id: string): string {
  return `/app?event=${encodeURIComponent(id)}`;
}

/** A role opens on Jobs, beside the list. */
export function jobHref(id: string): string {
  return `/app?view=jobs&job=${encodeURIComponent(id)}`;
}

/**
 * Where a call opens: an event on the week, a role on Jobs, and a way to sell
 * to a public buyer on the page of the first project it could be sold from.
 */
export function callHref(
  call: { readonly id: string; readonly kind: "job" | "event" | "rule" },
  firstProject: Pick<ProjectRow, "id"> | undefined,
): string {
  if (call.kind === "event") {
    return eventHref(call.id);
  }
  if (call.kind === "job") {
    return jobHref(call.id);
  }
  return firstProject ? `${projectPath(firstProject)}#selling` : "/app";
}
