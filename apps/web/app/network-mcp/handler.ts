import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";

export const NETWORK_MCP_PATH = "/network-mcp";
export const NETWORK_MCP_METADATA_PATH =
  "/.well-known/oauth-protected-resource/network-mcp";

const RESPONSE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

export interface NetworkMcpRouteDependencies {
  readonly enforceRateLimit: typeof enforceApiRateLimit;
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

export const networkMcpRouteDependencies = {
  enforceRateLimit: enforceApiRateLimit,
  oauthAdapter: null,
};

export async function handleNetworkMcpRequest(
  request: Request,
  dependencies: NetworkMcpRouteDependencies = networkMcpRouteDependencies,
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return withHeaders(
      new Response(null, {
        status: 204,
        headers: { Allow: "GET, POST, DELETE, OPTIONS" },
      }),
    );
  }
  const rateLimit = await dependencies.enforceRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return withHeaders(rateLimit.response);
  }
  return withHeaders(
    Response.json(
      {
        error: "oauth_unavailable",
        message:
          "The authenticated network MCP is not configured on this installation.",
      },
      { status: 503 },
    ),
    {
      "WWW-Authenticate": `Bearer resource_metadata="${metadataUrl(request)}"`,
    },
  );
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
  _adapter: null,
): Response {
  return unavailableMetadataResponse(request);
}

function resourceUrl(request: Request): string {
  return new URL(NETWORK_MCP_PATH, request.url).toString();
}
