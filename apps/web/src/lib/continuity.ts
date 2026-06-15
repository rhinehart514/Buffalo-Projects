/**
 * CONTINUITY — the third gesture, as a naming convention.
 *
 * The feeling: "nothing is lost." Moving between surfaces, the record/project
 * element PERSISTS and morphs (a shared-element view transition) instead of
 * reloading. The browser drives the morph; our only job is to name the SAME
 * element with the SAME `viewTransitionName` on both the page you leave and the
 * page you arrive at, so the browser pairs them.
 *
 * House timing lives in globals.css (`::view-transition-group(*)` uses the
 * slower settle curve; reduced-motion disables it). Soft navigations go through
 * next-view-transitions' Link/router; same-document swaps go through
 * `withViewTransition()` in lib/viewTransitions.ts.
 *
 * ── The rules surfaces MUST follow ──────────────────────────────────────────
 *
 * 1. A view-transition name must be UNIQUE per rendered page. If the same name
 *    appears twice on one page, the browser cannot decide which element to
 *    morph and silently drops the transition. So:
 *      - a project card and that project's hero share `vtProject(id)` — but they
 *        live on DIFFERENT pages (grid page vs. project page), so each page has
 *        the name exactly once. Correct.
 *      - a list that renders the same project twice on one page is a bug: only
 *        the first (or none) should carry the name. Guard with `seen` below.
 *
 * 2. Use the helpers here — never hand-write the string — so the convention
 *    stays single-sourced and a rename is one edit.
 *
 * 3. transform/opacity morph only. The browser handles it; do not also animate
 *    the element with framer during the navigation.
 */

/**
 * The builder's record shell — the one element that persists across every
 * surface that shows "the record" (landing preview → /join → /b/[handle] →
 * workspace). Fixed name: there is only ever one record container on a page.
 */
export const VT_RECORD = "vt-record" as const;

/**
 * A project's shared element. The card on a list and the hero on the project
 * page carry the SAME name so the card morphs into the hero. One per id, and
 * because card and hero live on different pages, the name is unique per page.
 */
export const vtProject = (id: string): string => `vt-project-${id}`;

/**
 * A milestone / work entry's shared element — for an entry that morphs from a
 * compact row into an expanded detail. One per id per page.
 */
export const vtEntry = (id: string): string => `vt-entry-${id}`;

/**
 * Build the inline `style` object for a shared element. Returns
 * `{ viewTransitionName }`. Spread onto the element:
 *   <article style={vtStyle(vtProject(project.id))}>
 */
export function vtStyle(name: string): { viewTransitionName: string } {
  return { viewTransitionName: name };
}

/**
 * Once-per-page guard. A view-transition name may appear only once on a
 * rendered page, but a list can legitimately hold the same project id more than
 * once (e.g. featured + in-grid). Create one guard per page render and let only
 * the FIRST occurrence claim the name; later occurrences get no name.
 *
 *   const claim = createVtNameGuard();
 *   // in the map:
 *   const name = claim(vtProject(project.id)); // string | undefined
 *   style={name ? vtStyle(name) : undefined}
 */
export function createVtNameGuard(): (name: string) => string | undefined {
  const seen = new Set<string>();
  return (name: string) => {
    if (seen.has(name)) {
      return undefined;
    }
    seen.add(name);
    return name;
  };
}
