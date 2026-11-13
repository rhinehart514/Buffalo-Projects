import "server-only";

import { builderRequest } from "@/builders/request";
import { BuildForbidden } from "@/lib/operationErrors";
import { projectModelEnabledFor } from "@/projects/agentAccess";

/**
 * Open to every signed-in builder. PROJECT_IMPORT_ALLOWLIST_ONLY=1 narrows it
 * back to the Project model allowlist (PROJECT_MODEL_BUILDER_IDS).
 */
export async function projectImportEnabledFor(uid: string): Promise<boolean> {
  if (process.env["PROJECT_IMPORT_ALLOWLIST_ONLY"] !== "1") {
    return true;
  }
  return projectModelEnabledFor(uid);
}

/** A signed-in session or a CLI/agent API key, same as the Project model. */
export function projectImportRequest(
  request: Request,
  operation: (actorId: string, actor: "owner" | "agent") => Promise<Response>,
): Promise<Response> {
  return builderRequest(
    request,
    async (actorId, actor) => {
      if (!(await projectImportEnabledFor(actorId))) {
        throw new BuildForbidden(
          "Your projects grid isn't open to this account yet",
        );
      }
      return operation(actorId, actor);
    },
    {
      credentials: "session-or-key",
      discloseForbidden: true,
      invalidMessage: "Invalid request",
      unavailableMessage: "Unable to complete this operation.",
      logPrefix: "[project-model] operation failed",
    },
  );
}
