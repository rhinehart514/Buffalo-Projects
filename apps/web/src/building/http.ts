import "server-only";

import { builderRequest } from "@/builders/request";

export function authenticatedBuildRequest(
  request: Request,
  operation: (actorId: string) => Promise<Response>,
): Promise<Response> {
  return builderRequest(request, operation, {
    credentials: "session",
    discloseForbidden: false,
    invalidMessage: "Invalid record",
    unavailableMessage:
      "Unable to complete this operation. Your prior record is unchanged.",
    logPrefix: "[building] operation failed",
  });
}

/**
 * For records an owner's agent may also keep: a signed-in session or the
 * builder's own key. The operation is told which one it is serving, so it can
 * hold back what needs the person present.
 */
export function authenticatedBuildOrAgentRequest(
  request: Request,
  operation: (actorId: string, actor: "owner" | "agent") => Promise<Response>,
): Promise<Response> {
  return builderRequest(request, operation, {
    credentials: "session-or-key",
    discloseForbidden: false,
    invalidMessage: "Invalid record",
    unavailableMessage:
      "Unable to complete this operation. Your prior record is unchanged.",
    logPrefix: "[building] operation failed",
  });
}
