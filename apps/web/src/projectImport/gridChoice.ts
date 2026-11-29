import "server-only";

import type { ProjectReference } from "@buffalo/schema";

import {
  atLevel,
  choiceFor,
  findByWorkProject,
  findProject,
  sharingOf,
  type ProjectChoice,
  type SharingLevel,
} from "./model";
import { setChoice } from "./store";
import {
  ensureWorkProject,
  type WorkProjectDependencies,
  workProjectDefaults,
} from "./workProject";

import type { Project } from "@/domain/projectContract";
import { projectVisibilityChanged } from "@/projectEngagements/visibility";
import { projectAuthoritySchema } from "@/projects/relationships";
import { projectDocument } from "@/projects/repository";
import { updateProject } from "@/projects/service";

type WorkProjectPrivacy = Project["privacy"];

/** What a Grid level means for the Work Project: team is still private to a stranger. */
export function privacyOfLevel(
  level: SharingLevel,
): "public" | "link" | "private" {
  if (level === "team") {
    return "private";
  }
  return level;
}

const WIDTH: Record<WorkProjectPrivacy, number> = {
  encrypted: 0,
  private: 0,
  link: 1,
  public: 2,
};

export interface GridChoiceDependencies extends WorkProjectDependencies {
  setChoice: (
    uid: string,
    repo: string,
    choice: ProjectChoice,
  ) => Promise<void>;
  readPrivacy: (
    uid: string,
    workProjectId: string,
  ) => Promise<WorkProjectPrivacy | null>;
  update: (
    uid: string,
    workProjectId: string,
    change: {
      privacy?: "public" | "link" | "private";
      title?: string;
      description?: string;
    },
  ) => Promise<void>;
  visibilityChanged: (reference: ProjectReference) => Promise<void>;
}

const defaults: GridChoiceDependencies = {
  ...workProjectDefaults,
  setChoice: (uid, repo, choice) => setChoice(uid, repo, choice),
  readPrivacy: async (uid, id) => {
    const stored = projectAuthoritySchema.safeParse(
      (await projectDocument(uid, id).get()).data(),
    );
    return stored.success ? stored.data.privacy : null;
  },
  update: (uid, id, change) => updateProject(uid, id, uid, change),
  visibilityChanged: (reference) => projectVisibilityChanged(reference),
};

export interface GridChoiceResult {
  /** The Work Project the entry is, once it has one. */
  workProjectId: string | null;
  /** What that Work Project is now, which is what asks and credits read. */
  privacy: WorkProjectPrivacy | null;
}

/**
 * The owner's choice for one Grid entry, written once for both records. The
 * level the owner picks sets the Work Project's privacy in the same request
 * (public and link as they are, team and private as private), and a new name or
 * line reaches it too, so the Grid and the Project can't disagree about who
 * can see it. An entry with no Work Project yet gets one first.
 *
 * The narrower record is always written first when letting go and last when
 * opening up, so a failure between the two writes can only leave the Project
 * more private than the Grid says.
 */
export async function setGridChoice(
  uid: string,
  repo: string,
  choice: ProjectChoice,
  deps: GridChoiceDependencies = defaults,
): Promise<GridChoiceResult> {
  const state = await deps.readState(uid);
  const entry = state ? findProject(state, repo) : undefined;
  const letsOut = choice.sharing !== undefined || choice.public !== undefined;
  if (!entry || !(choice.show || letsOut)) {
    await deps.setChoice(uid, repo, choice);
    return { workProjectId: null, privacy: null };
  }
  // The choice is stored first when it opens the entry up, so the Work Project
  // is never wider than what the owner chose.
  const target = letsOut ? privacyOfLevel(sharingOf(choice)) : null;
  const known = state?.workProjectIds?.[repo];
  const knownPrivacy = known ? await deps.readPrivacy(uid, known) : null;
  const narrowing =
    target !== null &&
    knownPrivacy !== null &&
    WIDTH[target] < WIDTH[knownPrivacy];
  if (!narrowing) {
    await deps.setChoice(uid, repo, choice);
  }
  const workProjectId = await ensureWorkProject(uid, repo, deps);
  if (!workProjectId) {
    return { workProjectId: null, privacy: null };
  }
  const current = await deps.readPrivacy(uid, workProjectId);
  const change: Parameters<GridChoiceDependencies["update"]>[2] = {};
  // An encrypted Project stays encrypted: it is already as private as a Grid
  // entry can ask for.
  if (target && !(target === "private" && current === "encrypted")) {
    if (target !== current) {
      change.privacy = target;
    }
  }
  if (choice.title !== undefined) {
    change.title = choice.title;
  }
  if (choice.description !== undefined) {
    change.description = choice.description;
  }
  if (Object.keys(change).length > 0) {
    await deps.update(uid, workProjectId, change);
  }
  if (narrowing) {
    await deps.setChoice(uid, repo, choice);
  }
  if (change.privacy) {
    await deps.visibilityChanged({ ownerId: uid, projectId: workProjectId });
  }
  return {
    workProjectId,
    privacy: change.privacy ?? current,
  };
}

/**
 * The Work Project's privacy was changed directly, not through the Grid: the
 * Grid entry it is follows, so the Profile never shows a level the Project
 * doesn't have. A team level stays while the Project stays private.
 */
export async function followWorkProjectPrivacy(
  uid: string,
  workProjectId: string,
  privacy: WorkProjectPrivacy,
  deps: Pick<GridChoiceDependencies, "readState" | "setChoice"> = defaults,
): Promise<void> {
  const state = await deps.readState(uid);
  const entry = state ? findByWorkProject(state, workProjectId) : undefined;
  if (!state || !entry) {
    return;
  }
  const choice = choiceFor(state, entry);
  const now = sharingOf(choice);
  const level: SharingLevel =
    privacy === "public" || privacy === "link"
      ? privacy
      : now === "team"
        ? "team"
        : "private";
  if (level !== now) {
    await deps.setChoice(uid, entry.fullName, atLevel(choice, level));
  }
}
