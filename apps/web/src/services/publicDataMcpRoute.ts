import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { NextResponse } from "next/server";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import {
  reserveDiscoveryOrgQuery,
  verifyDiscoveryOrgRequest,
  type DiscoveryOrgIdentity,
} from "@/services/discoveryOrgService";

/**
 * Shared HTTP handling for the free, read-only public-data MCP servers
 * (Jobs, Events): CORS, optional organization keys with fair-use quotas,
 * rate limiting, and stateless Streamable HTTP.
 */
export interface PublicDataMcpRouteOptions {
  path: string;
  /** Rate-limit bucket prefix for organization-key traffic. */
  rateLimitScope: string;
  name: string;
  description: string;
  privacy: string;
  tools: readonly string[];
  createServer: () => McpServer;
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Authorization, Content-Type, MCP-Protocol-Version, MCP-Session-Id",
  "Access-Control-Expose-Headers": "MCP-Session-Id",
} as const;

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(CORS_HEADERS)) {
    headers.set(name, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function jsonRpcError(
  id: string | number | null,
  code: number,
  message: string,
  status: number,
) {
  return withCors(
    NextResponse.json(
      { jsonrpc: "2.0", id, error: { code, message } },
      { status },
    ),
  );
}

async function optionalOrganizationIdentity(
  request: Request,
): Promise<DiscoveryOrgIdentity | null | "invalid"> {
  if (!request.headers.has("Authorization")) {
    return null;
  }
  return (await verifyDiscoveryOrgRequest(request)) ?? "invalid";
}

async function requestEnvelope(request: Request): Promise<{
  id: string | number | null;
  method: string | null;
}> {
  try {
    const body: unknown = await request.clone().json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return { id: null, method: null };
    }
    const record = body as Record<string, unknown>;
    const rawId = record["id"];
    return {
      id: typeof rawId === "string" || typeof rawId === "number" ? rawId : null,
      method: typeof record["method"] === "string" ? record["method"] : null,
    };
  } catch {
    return { id: null, method: null };
  }
}

export function createPublicDataMcpRoute(options: PublicDataMcpRouteOptions) {
  function GET(request: Request) {
    return withCors(
      NextResponse.json({
        name: options.name,
        description: options.description,
        endpoint: new URL(options.path, request.url).toString(),
        transport: "MCP Streamable HTTP",
        authentication: {
          required: false,
          organizationKeys:
            "Optional free partner keys provide organization-level usage attribution and fair-use limits.",
        },
        privacy: options.privacy,
        tools: options.tools,
      }),
    );
  }

  function OPTIONS() {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  async function POST(request: Request) {
    const [identity, envelope] = await Promise.all([
      optionalOrganizationIdentity(request),
      requestEnvelope(request),
    ]);
    if (identity === "invalid") {
      return jsonRpcError(envelope.id, -32001, "Invalid organization key", 401);
    }

    const rateLimit = await enforceApiRateLimit(
      request,
      identity ? `${options.rateLimitScope}:${identity.orgId}` : undefined,
    );
    if (!rateLimit.allowed && rateLimit.response) {
      return withCors(rateLimit.response);
    }

    if (identity && envelope.method === "tools/call") {
      const reservation = await reserveDiscoveryOrgQuery(identity.orgId);
      if (!reservation.ok) {
        return reservation.reason === "quota-exceeded"
          ? jsonRpcError(
              envelope.id,
              -32002,
              "Organization fair-use limit reached. Contact Buffalo Projects for a free limit increase.",
              429,
            )
          : jsonRpcError(
              envelope.id,
              -32001,
              "Organization key is unavailable",
              401,
            );
      }
    }

    const server = options.createServer();
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    await server.connect(transport);
    try {
      return withCors(await transport.handleRequest(request));
    } finally {
      await server.close();
    }
  }

  return { GET, OPTIONS, POST };
}
