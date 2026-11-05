import "server-only";

import { verifyApiKey } from "@/lib/http/apiKeyAuth";
import { builderRequest } from "@/lib/http/builderRequest";
import { verifyBuilderSubject } from "@/lib/http/networkAuth";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";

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
  return (
    request: Request,
    operation: (ownerId: string, actor: "owner" | "agent") => Promise<Response>,
  ): Promise<Response> =>
    builderRequest(
      request,
      operation,
      {
        credentials: "actor",
        unauthorizedMessage: "Sign in or supply an active owner API key",
        invalidMessage: "Invalid record",
        unavailableMessage:
          "Unable to complete this operation. Retry with the same action.",
        logPrefix: "[opportunity-actions] operation failed",
      },
      ports,
    );
}
export const authenticatedOpportunityRequest = createOpportunityRequest();
