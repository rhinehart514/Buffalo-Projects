import "server-only";

import { z } from "zod";

import { builderRequest } from "@/builders/request";
import { intelligenceEnabled } from "@/intelligence/policy";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { buildJson } from "@/lib/http/response";
import { BuildInvalid } from "@/lib/operationErrors";

export function unavailable(): Response | null {
  return intelligenceEnabled()
    ? null
    : buildJson({ error: "Not available" }, 404);
}
export function privateIntelligenceRequest(
  request: Request,
  operation: (ownerId: string) => Promise<Response>,
): Promise<Response> | Response {
  return (
    unavailable() ??
    builderRequest(request, operation, {
      credentials: "session",
      discloseForbidden: false,
      invalidMessage: "Invalid record",
      unavailableMessage:
        "Unable to complete this operation. Your prior record is unchanged.",
      logPrefix: "[building] operation failed",
    })
  );
}
export async function publicIntelligenceRequest(
  request: Request,
  operation: () => Promise<Response>,
) {
  const disabled = unavailable();
  if (disabled) {
    return disabled;
  }
  if (!(await enforceApiRateLimit(request)).allowed) {
    return buildJson({ error: "Too many requests. Try again shortly." }, 429);
  }
  try {
    return await operation();
  } catch (error) {
    if (
      error instanceof BuildInvalid ||
      error instanceof z.ZodError ||
      error instanceof SyntaxError
    ) {
      return buildJson({ error: "Invalid discovery request" }, 400);
    }
    return buildJson(
      { error: "Discovery is temporarily unavailable. No request was saved." },
      503,
    );
  }
}
