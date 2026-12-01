import "server-only";

import type { RemoveDependencies } from "./removeProject";

import { executeAsk, listProjectAsks } from "@/projectAsks/service";
import {
  executeBuilderEngagement,
  listProjectEngagements,
} from "@/projectEngagements/service";
import { gridIdOf, LINKED_OWNER } from "@/projectImport/model";
import { readImportState, removeLinkedProject } from "@/projectImport/store";
import { resolveEditableProject } from "@/projects/repository";
import { deleteProject } from "@/projects/service";

/**
 * Removing, on the owner's own authority: every step goes through the same
 * service the owner uses one at a time, so each checks the caller again.
 */
export function removeDependencies(uid: string): RemoveDependencies {
  const reference = (projectId: string) => ({ ownerId: uid, projectId });
  return {
    async authority(projectId) {
      const resolved = await resolveEditableProject(projectId, uid);
      return resolved
        ? {
            isStorageOwner: resolved.isStorageOwner,
            coOwners: resolved.project.coOwnerIds?.length ?? 0,
            title: resolved.project.title,
          }
        : null;
    },
    listAsks: (projectId) => listProjectAsks(uid, reference(projectId)),
    async withdrawAsk(ask) {
      await executeAsk(uid, {
        action: "withdraw",
        id: ask.id,
        expectedRevision: ask.revision,
      });
    },
    listEngagements: (projectId) =>
      listProjectEngagements(uid, reference(projectId)),
    async settle(view, action) {
      await executeBuilderEngagement(uid, {
        action,
        id: view.id,
        expectedRevision: view.revision,
        note: "",
      });
    },
    async linkedEntry(projectId) {
      const state = await readImportState(uid);
      const gridId = state ? gridIdOf(state, projectId) : undefined;
      return gridId?.startsWith(`${LINKED_OWNER}/`) ? gridId : null;
    },
    removeEntry: (gridId) => removeLinkedProject(uid, gridId),
    deleteProject: (projectId) => deleteProject(uid, projectId, uid),
  };
}
