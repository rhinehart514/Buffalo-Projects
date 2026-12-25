import { BodyReadError, readTextBody } from "@/lib/http/body";
import { RecordRuleBroken } from "@/projectRecord/core";
import {
  OAuthError,
  oauthErrorResponse,
  oauthJson,
  sameResource,
  tokenRequestSchema,
} from "@/projectRecord/oauth";
import type { RateLimitResult } from "@/services/http/requestRateLimit";

/** OAuth sends a form; a few clients send JSON. Both are read the same way. */
async function readTokenRequest(request: Request) {
  const text = await readTextBody(request, {
    maxBytes: 8_000,
    requireBody: true,
    fatalUtf8: true,
  });
  const type = request.headers.get("Content-Type")?.toLowerCase() ?? "";
  return tokenRequestSchema.safeParse(
    type.startsWith("application/json")
      ? JSON.parse(text)
      : Object.fromEntries(new URLSearchParams(text)),
  );
}

/**
 * The code a person approved, traded once for an agent key. The key is the
 * access token: it works on /api/agent/mcp, shows in the person's key list
 * under the app's name, and stops working the moment they revoke it.
 */
export interface TokenDependencies {
  limit: (request: Request) => Promise<RateLimitResult>;
  exchange: (input: {
    code: string;
    clientId: string;
    redirectUri: string;
    codeVerifier: string;
  }) => Promise<{ token: string; scope: string }>;
  site: () => string;
}

export function createTokenPost(dependencies: TokenDependencies) {
  return async function POST(request: Request): Promise<Response> {
    const limit = await dependencies.limit(request);
    if (!limit.allowed) {
      return oauthJson({ error: "slow_down" }, 429);
    }
    let input: Awaited<ReturnType<typeof readTokenRequest>>;
    try {
      input = await readTokenRequest(request);
    } catch (error) {
      return oauthErrorResponse(
        new OAuthError(
          "invalid_request",
          error instanceof BodyReadError
            ? error.message
            : "Send a form-encoded token request.",
        ),
      );
    }
    if (!input.success) {
      return oauthErrorResponse(
        new OAuthError("invalid_request", "The token request is malformed."),
      );
    }
    const {
      grant_type,
      code,
      redirect_uri,
      client_id,
      code_verifier,
      resource,
    } = input.data;
    if (grant_type !== "authorization_code") {
      return oauthErrorResponse(
        new OAuthError(
          "unsupported_grant_type",
          "Only authorization_code is supported. Keys don't expire, so there's nothing to refresh.",
        ),
      );
    }
    if (!code || !redirect_uri || !client_id || !code_verifier) {
      return oauthErrorResponse(
        new OAuthError(
          "invalid_request",
          "Send code, redirect_uri, client_id and code_verifier.",
        ),
      );
    }
    if (resource && !sameResource(resource, dependencies.site())) {
      return oauthErrorResponse(
        new OAuthError(
          "invalid_target",
          "This token only works on the Buffalo Projects MCP (/mcp).",
        ),
      );
    }
    try {
      const issued = await dependencies.exchange({
        code,
        clientId: client_id,
        redirectUri: redirect_uri,
        codeVerifier: code_verifier,
      });
      return oauthJson({
        access_token: issued.token,
        token_type: "Bearer",
        scope: issued.scope,
      });
    } catch (error) {
      if (error instanceof OAuthError) {
        return oauthErrorResponse(
          error,
          error.code === "invalid_client" ? 401 : 400,
        );
      }
      if (error instanceof RecordRuleBroken) {
        // Fifty live keys: the person has to revoke one first.
        return oauthErrorResponse(
          new OAuthError("invalid_grant", error.message),
        );
      }
      throw error;
    }
  };
}
