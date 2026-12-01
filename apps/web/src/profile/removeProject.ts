// Removing a project takes everything it put out into the world with it, in
// one request on the owner's authority: its asks are withdrawn, credit
// requests still waiting are taken back or declined, its board entry goes,
// and then the project. Any step that fails stops it before the delete.

import type { ProjectAsk } from "@/projectAsks/contracts";
import type { EngagementView } from "@/projectEngagements/contracts";

/** Who may remove a Project, read from the Project itself. */
export interface RemoveAuthority {
  /** True only for the builder whose collection holds it. */
  readonly isStorageOwner: boolean;
  readonly coOwners: number;
  readonly title: string;
}

/** What removing needs from storage, so tests can stand in. */
export interface RemoveDependencies {
  /** Null when the caller can't edit it, or it isn't there. */
  readonly authority: (
    workProjectId: string,
  ) => Promise<RemoveAuthority | null>;
  readonly listAsks: (workProjectId: string) => Promise<readonly ProjectAsk[]>;
  readonly withdrawAsk: (ask: ProjectAsk) => Promise<void>;
  /** Engagements on this Project, from its owner's side. */
  readonly listEngagements: (
    workProjectId: string,
  ) => Promise<readonly EngagementView[]>;
  readonly settle: (
    view: EngagementView,
    action: "withdraw" | "decline",
  ) => Promise<void>;
  /** The board entry added by address or name that stands for it, if any. */
  readonly linkedEntry: (workProjectId: string) => Promise<string | null>;
  readonly removeEntry: (gridId: string) => Promise<void>;
  readonly deleteProject: (workProjectId: string) => Promise<void>;
}

/** A refusal before anything changed, said in the owner's words. */
export class CannotRemove extends Error {
  constructor(
    message: string,
    readonly status: 403 | 404 | 409,
  ) {
    super(message);
  }
}

/** What removing does, said beside the button before anyone presses it. */
export const REMOVE_WORDS =
  "Removing it withdraws its asks and takes back credit requests still waiting. Credits both sides confirmed leave with its page.";

/**
 * Remove one Project. Only the builder whose collection holds it can, and
 * not while anyone else co-owns it; both are checked before anything moves.
 * Credits both sides confirmed are left as they are: they show only while
 * the Project's page is public, and its page goes with it.
 */
export async function removeProject(
  workProjectId: string,
  deps: RemoveDependencies,
): Promise<void> {
  const authority = await deps.authority(workProjectId);
  if (!authority) {
    throw new CannotRemove("That project isn’t one of yours.", 404);
  }
  if (!authority.isStorageOwner) {
    throw new CannotRemove(
      `${authority.title} isn’t yours to remove. Its owner can remove it.`,
      403,
    );
  }
  if (authority.coOwners > 0) {
    throw new CannotRemove(
      `Others co-own ${authority.title}. Remove them from it first, then remove it.`,
      409,
    );
  }
  for (const ask of await deps.listAsks(workProjectId)) {
    if (ask.publication !== "withdrawn" && ask.lifecycle === "open") {
      await deps.withdrawAsk(ask);
    }
  }
  const waiting = (await deps.listEngagements(workProjectId)).filter(
    (view) => view.state === "proposed",
  );
  for (const view of waiting) {
    await deps.settle(
      view,
      view.proposal.side === "project" ? "withdraw" : "decline",
    );
  }
  const entry = await deps.linkedEntry(workProjectId);
  if (entry) {
    await deps.removeEntry(entry);
  }
  await deps.deleteProject(workProjectId);
}
