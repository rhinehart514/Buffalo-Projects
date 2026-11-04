import "server-only";

import { z } from "zod";

import { buildJson } from "@/building/http";
import { BuildConflict, BuildForbidden, BuildInvalid } from "@/building/store";
import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyBuilderSubject } from "@/lib/networkAuth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";

export interface OpportunityRequestPorts {
  readonly limit: (
    request: Request,
  ) => Promise<{ allowed: boolean; response?: Response }>;
  readonly session: (request: Request) => Promise<{ uid: string } | null>;
  readonly key: (request: Request) => Promise<{ uid: string } | null>;
}
export function createOpportunityRequest(
  overrides: Partial<OpportunityRequestPorts> = {},
) {
  const ports: OpportunityRequestPorts = {
    limit: enforceApiRateLimit,
    session: (request) =>
      verifyBuilderSubject(request, { requireBuilder: true }),
    key: verifyApiKey,
    ...overrides,
  };
  /** A key authorizes this owner's integration, never impersonates a manual action. */
  return async function authenticatedOpportunityRequest(
    request: Request,
    operation: (ownerId: string, actor: "owner" | "agent") => Promise<Response>,
  ): Promise<Response> {
    const limit = await ports.limit(request);
    if (!limit.allowed) {
      return limit.response ?? buildJson({ error: "Rate limit exceeded" }, 429);
    }
    const isKey =
      request.headers.get("Authorization")?.startsWith("Bearer bp_") === true;
    const identity = isKey
      ? await ports.key(request)
      : await ports.session(request);
    if (!identity) {
      return buildJson(
        { error: "Sign in or supply an active owner API key" },
        401,
      );
    }
    try {
      return await operation(identity.uid, isKey ? "agent" : "owner");
    } catch (error) {
      if (error instanceof BuildConflict) {
        return buildJson({ error: error.message }, 409);
      }
      if (error instanceof BuildForbidden) {
        return buildJson({ error: "This record is unavailable" }, 403);
      }
      if (error instanceof BuildInvalid || error instanceof z.ZodError) {
        return buildJson(
          {
            error:
              error instanceof BuildInvalid ? error.message : "Invalid record",
          },
          400,
        );
      }
      console.error(
        "[opportunity-actions] operation failed",
        error instanceof Error ? error.name : "UnknownError",
      );
      return buildJson(
        {
          error:
            "Unable to complete this operation. Retry with the same action.",
        },
        503,
      );
    }
  };
}
export const authenticatedOpportunityRequest = createOpportunityRequest();
