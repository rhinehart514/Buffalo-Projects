/**
 * CONTINUITY — the third gesture, as a naming convention.
 *
 * The feeling: "nothing is lost." Moving between surfaces, the record/project
 * element PERSISTS and morphs (a shared-element view transition) instead of
 * reloading. The browser drives the morph; our only job is to name the SAME
 * element with the SAME `viewTransitionName` on both the page you leave and the
 * page you arrive at, so the browser pairs them.
 *
 * View-transition names must be unique per rendered page. The browser handles
 * transform and opacity during navigation, so callers should not animate the
 * same element independently.
 */

/**
 * Build the inline `style` object for a shared element. Returns
 * `{ viewTransitionName }`. Spread onto the element that participates in the
 * transition.
 */
export function vtStyle(name: string): { viewTransitionName: string } {
  return { viewTransitionName: name };
}
