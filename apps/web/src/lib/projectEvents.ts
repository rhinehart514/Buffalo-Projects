// Client-side signal that the project list changed (publish, create,
// delete) so always-mounted chrome like the sidebar can refetch instead of
// showing stale lifecycle badges. Window events keep this dependency-free —
// no store coupling for a fire-and-forget refresh hint.
export const PROJECTS_CHANGED_EVENT = "buffalo:projects-changed";
export const BUILDER_CHANGED_EVENT = "buffalo:builder-changed";

export function emitProjectsChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PROJECTS_CHANGED_EVENT));
  }
}

export function emitBuilderChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(BUILDER_CHANGED_EVENT));
  }
}
