import "server-only";

import { builderRequest } from "@/lib/http/builderRequest";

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
