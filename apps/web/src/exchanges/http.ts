import "server-only";

import { builderRequest } from "@/builders/request";

/** A signed-in session or the person's own agent key: both act as the owner. */
export function recordRequest(
  request: Request,
  operation: (uid: string) => Promise<Response>,
): Promise<Response> {
  return builderRequest(request, operation, {
    credentials: "session-or-key",
    discloseForbidden: true,
    invalidMessage: "Invalid request",
    unavailableMessage: "Unable to complete this operation.",
    logPrefix: "[record] operation failed",
  });
}
