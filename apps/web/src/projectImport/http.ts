import "server-only";

import { BuildForbidden } from "@/building/store";
import { projectModelRequest } from "@/projectModel/http";
import { projectModelEnabledFor } from "@/projectModel/service";

export { buildJson, readBuildBody } from "@/projectModel/http";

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
  operation: (actorId: string) => Promise<Response>,
): Promise<Response> {
  return projectModelRequest(request, async (actorId) => {
    if (!(await projectImportEnabledFor(actorId))) {
      throw new BuildForbidden(
        "Your projects grid isn't open to this account yet",
      );
    }
    return operation(actorId);
  });
}
