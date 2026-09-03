import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";

import { createPublicReader } from "../mcp/publicNetwork";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import {
  NETWORK_MCP_SCOPES,
  protectedResourceMetadataSchema,
  createNetworkMcpServer,
  extractBearerToken,
  validateMcpAuthInfo,
  type AuthenticatedMcpPrincipal,
  type NetworkMcpServerDependencies,
  type PublicNetworkMcpReader,
} from "@/networkMcp";

export const NETWORK_MCP_PATH = "/network-mcp";
export const NETWORK_MCP_METADATA_PATH =
  "/.well-known/oauth-protected-resource/network-mcp";

const RESPONSE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

/**
 * Host-specific OAuth integration seam. The application intentionally does
 * not decode JWTs or pretend Firebase ID tokens are OAuth access tokens. A
 * deployment supplies a verifier only after it has selected an issuer and
 * implemented signature, issuer, expiry, resource, and audience checks.
 */
export interface NetworkMcpOAuthAdapter {
  readonly authorizationServer: string;
  /**
   * Return AuthInfo only after cryptographic verification. Include the stable
   * token subject as `extra.subject`; the SDK type keeps provider claims there.
   */
  verifyAccessToken(token: string): Promise<AuthInfo>;
}

export interface NetworkMcpServerFactoryInput {
  readonly protectedResource: string;
  readonly resolvePrincipal: (
    authInfo: AuthInfo | null | undefined,
  ) => AuthenticatedMcpPrincipal | null;
  readonly publicReader: PublicNetworkMcpReader;
}

export interface NetworkMcpRouteDependencies {
  readonly enforceRateLimit: typeof enforceApiRateLimit;
  readonly oauthAdapter?: NetworkMcpOAuthAdapter | null;
  readonly createServer: (input: NetworkMcpServerFactoryInput) => McpServer;
  readonly publicReader: PublicNetworkMcpReader;
}

function resourceUrl(request: Request): string {
  return new URL(NETWORK_MCP_PATH, request.url).toString();
}

export function metadataUrl(request: Request): string {
  return new URL(NETWORK_MCP_METADATA_PATH, request.url).toString();
}

function withHeaders(
  response: Response,
  extra?: Record<string, string>,
): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(RESPONSE_HEADERS)) {
    headers.set(name, value);
  }
  for (const [name, value] of Object.entries(extra ?? {})) {
    headers.set(name, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function errorResponse(
  status: number,
  error: string,
  message: string,
  request: Request,
): Response {
  const headers: Record<string, string> = {};
  if (status === 401 || status === 503) {
    headers["WWW-Authenticate"] =
      `Bearer resource_metadata="${metadataUrl(request)}"`;
  }
  return withHeaders(Response.json({ error, message }, { status }), headers);
}

function optionsResponse(): Response {
  return withHeaders(
    new Response(null, {
      status: 204,
      headers: { Allow: "GET, POST, DELETE, OPTIONS" },
    }),
  );
}

function principalFromAuthInfo(
  authInfo: AuthInfo | null | undefined,
  protectedResource: string,
): AuthenticatedMcpPrincipal | null {
  if (!authInfo) {
    return null;
  }
  // The MCP SDK's AuthInfo intentionally leaves the token subject in the
  // provider-specific `extra` bag. The adapter must supply that verified
  // subject; this bridge never derives one from an email or client id.
  const directSubject = (authInfo as AuthInfo & { subject?: unknown }).subject;
  const extraSubject = authInfo.extra?.["subject"];
  const subject =
    typeof directSubject === "string"
      ? directSubject
      : typeof extraSubject === "string"
        ? extraSubject
        : null;
  if (!subject?.trim()) {
    return null;
  }
  const subjectBearingAuthInfo: AuthInfo & { readonly subject: string } = {
    ...authInfo,
    subject,
  };
  const validation = validateMcpAuthInfo(subjectBearingAuthInfo, {
    resource: protectedResource,
  });
  if (!validation.valid || !validation.token) {
    return null;
  }
  return {
    subject: validation.token.subject,
    clientId: validation.token.clientId,
    scopes: validation.token.scopes,
    resource: validation.token.resource,
    expiresAt: validation.token.expiresAt,
  };
}

/**
 * The default factory exposes the network read tools and registers protected
 * command tools whose capability service is deliberately absent until the
 * corresponding domain adapters are wired. Those commands fail closed inside
 * `createNetworkMcpServer` rather than mutating a legacy collection.
 */
function defaultServerFactory(input: NetworkMcpServerFactoryInput): McpServer {
  const dependencies: NetworkMcpServerDependencies = {
    publicReader: input.publicReader,
    protectedResource: input.protectedResource,
    resolvePrincipal: ({ authInfo }) => input.resolvePrincipal(authInfo),
  };
  return createNetworkMcpServer(dependencies);
}

const defaultDependencies: NetworkMcpRouteDependencies = {
  enforceRateLimit: enforceApiRateLimit,
  // There is no OAuth issuer in this installation yet. Keeping this undefined
  // makes both the resource route and its metadata truthful and fail closed.
  oauthAdapter: null,
  createServer: defaultServerFactory,
  publicReader: createPublicReader(),
};

/**
 * Handle one stateless Streamable HTTP request. Authentication is performed
 * before the SDK sees the message, and only a sanitized AuthInfo reaches the
 * MCP server; the bearer token is never passed to a domain capability.
 */
export async function handleNetworkMcpRequest(
  request: Request,
  dependencies: NetworkMcpRouteDependencies = defaultDependencies,
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return optionsResponse();
  }

  const rateLimit = await dependencies.enforceRateLimit(request, "network-mcp");
  if (!rateLimit.allowed && rateLimit.response) {
    return withHeaders(rateLimit.response);
  }

  if (!dependencies.oauthAdapter) {
    return errorResponse(
      503,
      "oauth_unavailable",
      "The authenticated network MCP is not configured on this installation.",
      request,
    );
  }

  const token = extractBearerToken(request.headers.get("Authorization"));
  if (!token) {
    return errorResponse(
      401,
      "invalid_token",
      "A Bearer access token is required.",
      request,
    );
  }

  const protectedResource = resourceUrl(request);
  let verified: AuthInfo;
  try {
    verified = await dependencies.oauthAdapter.verifyAccessToken(token);
  } catch {
    return errorResponse(
      401,
      "invalid_token",
      "The access token could not be verified.",
      request,
    );
  }

  const principal = principalFromAuthInfo(verified, protectedResource);
  if (!principal) {
    return errorResponse(
      401,
      "invalid_token",
      "The access token is not valid for this MCP resource.",
      request,
    );
  }

  // AuthInfo.token is required by the SDK type, but no downstream callback
  // receives the supplied bearer. This sentinel prevents accidental token
  // passthrough if a future handler logs or serializes AuthInfo.
  const sanitizedAuthInfo: AuthInfo & { readonly subject: string } = {
    token: "",
    subject: principal.subject,
    clientId: principal.clientId,
    scopes: [...principal.scopes],
    resource: new URL(principal.resource),
    expiresAt: principal.expiresAt
      ? Math.floor(principal.expiresAt / 1_000)
      : undefined,
    extra: { subject: principal.subject },
  };
  const server = dependencies.createServer({
    protectedResource,
    publicReader: dependencies.publicReader,
    resolvePrincipal: (authInfo) => {
      const resolved = principalFromAuthInfo(authInfo, protectedResource);
      if (!resolved || resolved.subject !== principal.subject) {
        return null;
      }
      return resolved;
    },
  });
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  try {
    await server.connect(transport);
    const response = await transport.handleRequest(request, {
      authInfo: sanitizedAuthInfo,
    });
    return withHeaders(response);
  } finally {
    await server.close();
  }
}

export function networkMcpProtectedResourceMetadata(
  request: Request,
  adapter: NetworkMcpOAuthAdapter | null | undefined,
): Record<string, unknown> | null {
  if (!adapter) {
    return null;
  }
  return {
    resource: resourceUrl(request),
    authorization_servers: [adapter.authorizationServer],
    scopes_supported: [...NETWORK_MCP_SCOPES],
    bearer_methods_supported: ["header"],
  };
}

export function unavailableMetadataResponse(request: Request): Response {
  return withHeaders(
    Response.json(
      {
        error: "oauth_unavailable",
        message:
          "OAuth protected-resource metadata is unavailable until an authorization server is configured.",
        resource: resourceUrl(request),
      },
      { status: 503 },
    ),
  );
}

export function networkMcpMetadataResponse(
  request: Request,
  adapter: NetworkMcpOAuthAdapter | null | undefined,
): Response {
  const metadata = networkMcpProtectedResourceMetadata(request, adapter);
  const parsed = metadata
    ? protectedResourceMetadataSchema.safeParse(metadata)
    : null;
  if (!parsed?.success) {
    return unavailableMetadataResponse(request);
  }
  return withHeaders(
    Response.json(parsed.data, {
      status: 200,
      headers: { "Cache-Control": "public, max-age=300" },
    }),
  );
}

export { defaultDependencies as networkMcpRouteDependencies };
