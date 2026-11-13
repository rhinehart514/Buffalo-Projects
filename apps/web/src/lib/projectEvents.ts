// Client-side signal that the builder's own record changed (name, handle,
// picture) so mounted screens can read it again. A window event keeps this
// dependency-free: no store coupling for a fire-and-forget refresh hint.
export const BUILDER_CHANGED_EVENT = "buffalo:builder-changed";

export function emitBuilderChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(BUILDER_CHANGED_EVENT));
  }
}
