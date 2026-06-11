// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// WORK LOG SERVICE — the converged read-model
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// One function, `getWorkLog`, returns a builder's timeline as a single
// sorted `WorkEntry[]`. Post storage convergence (WORK-SPEC §2.1) the work
// entry is the ONE stored shape: milestone-grade updates are work entries
// carrying a `narrative`, so there is no longer a separate milestone store to
// union. Every reader — the human record page AND the agent JSON twin —
// consumes this one function.

import { getWorkEntries } from "@/services/workEntryService";
import type { WorkEntry } from "@/types/domain";

// A project-scoped item is visible if it has no project (unlinked entries
// always show) or its project is in the visible set. Mirrors the rule the
// record page and JSON route already apply (builderPageHelpers
// .hasVisibleProjectScope) — kept inline so the service has no backward
// dependency on a page component.
function inVisibleScope(
  projectId: string | undefined,
  visibleProjectIds: Set<string>,
): boolean {
  return !projectId || visibleProjectIds.has(projectId);
}

export interface GetWorkLogOptions {
  /** Project ids the caller has resolved as visible (public + token-shared). */
  visibleProjectIds: Set<string>;
  /**
   * Public-record mode. When true (the /b/[handle] and /json paths), only
   * published milestones and public work entries are folded in, and only
   * items within the visible project scope. When false (owner/hub paths),
   * everything is returned and scope filtering is skipped.
   */
  publicOnly: boolean;
  /** Cap on the work-entry slice fetched from storage. */
  workEntryLimit?: number;
}

/**
 * The converged timeline read-model. Returns one `WorkEntry[]`, newest first.
 * Milestone-grade entries carry a `narrative`; there is no separate milestone
 * store to union since the storage convergence (WORK-SPEC §2.1).
 *
 * Degrades gracefully: if the read throws (e.g. a Firestore index still
 * building) it returns an empty log rather than failing the page, matching the
 * record page's existing try/catch tolerance.
 */
export async function getWorkLog(
  builderId: string,
  opts: GetWorkLogOptions,
): Promise<WorkEntry[]> {
  const { visibleProjectIds, publicOnly } = opts;

  const workEntries = await getWorkEntries(builderId, {
    publicOnly,
    ...(opts.workEntryLimit ? { limit: opts.workEntryLimit } : {}),
  }).catch(() => [] as WorkEntry[]);

  const visible = publicOnly
    ? workEntries.filter((e) => inVisibleScope(e.projectId, visibleProjectIds))
    : workEntries;

  return [...visible].sort(
    (a, b) => b.occurredAt.getTime() - a.occurredAt.getTime(),
  );
}
