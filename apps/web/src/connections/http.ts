import "server-only";

import { builderRequest } from "@/builders/request";
import { BuildForbidden } from "@/lib/operationErrors";
import { projectImportEnabledFor } from "@/projectImport/http";

/**
 * A signed-in session only. A connection holds a credential for someone
 * else's system, so an API key, which an agent may hold, can't make or change
 * one. The Grid being open to the account is the same gate as its Results.
 */
export function connectionsRequest(
  request: Request,
  operation: (uid: string) => Promise<Response>,
): Promise<Response> {
  return builderRequest(
    request,
    async (uid) => {
      if (!(await projectImportEnabledFor(uid))) {
        throw new BuildForbidden("Connections aren't open to this account yet");
      }
      return operation(uid);
    },
    {
      credentials: "session",
      discloseForbidden: true,
      invalidMessage: "Invalid request",
      unavailableMessage: "Unable to complete this operation.",
      logPrefix: "[connections] operation failed",
    },
  );
}
