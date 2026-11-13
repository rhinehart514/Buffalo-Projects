import "server-only";

import { z } from "zod";

import { builderRequest } from "@/builders/request";
import { BodyReadError, parseJsonBody } from "@/lib/http/body";
import { BuildInvalid } from "@/lib/operationErrors";

/** A signed-in session or the person's own CLI/agent key: both act as the owner. */
export function agentSkillsRequest(
  request: Request,
  operation: (uid: string) => Promise<Response>,
): Promise<Response> {
  return builderRequest(request, operation, {
    credentials: "session-or-key",
    discloseForbidden: true,
    invalidMessage: "Invalid request",
    unavailableMessage: "Unable to complete this operation.",
    logPrefix: "[agent-skills] operation failed",
  });
}

/** A whole synced list can be a few hundred lines, so it may be larger than the default body. */
export async function readSkillsBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<T> {
  try {
    return await parseJsonBody(request, schema, {
      maxBytes: 262_144,
      requireJson: true,
      requireBody: true,
      cancelFailure: "propagate",
    });
  } catch (error) {
    if (error instanceof BodyReadError) {
      throw new BuildInvalid(
        error.kind === "too-large"
          ? "That list is too large to sync"
          : error.message,
      );
    }
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      throw new BuildInvalid("Request does not match this operation");
    }
    throw error;
  }
}
