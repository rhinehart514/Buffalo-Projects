import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { NextResponse } from "next/server";

import {
  reserveDiscoveryOrgQuery,
  verifyDiscoveryOrgRequest,
  type DiscoveryOrgIdentity,
} from "@/discovery/discoveryOrgService";
import {
  MCP_CORS_HEADERS as CORS_HEADERS,
  mcpRequestEnvelope as requestEnvelope,
  mcpJsonRpcError as jsonRpcError,
} from "@/lib/http/mcp";
import {
  boundedPublicMcpRequest,
  PublicMcpRequestError,
} from "@/lib/http/mcpRequest";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { responseDecorator } from "@/lib/http/response";
import { enforceMcpIpLimit, type McpRateLimitResult } from "@/lib/mcpRateLimit";
import { publicPageUrl } from "@/lib/publicPages";
import { logMcpUsage } from "@/ops/mcpUsage";

/**
 * Shared HTTP handling for the free public-data MCP servers (Jobs, Events):
 * CORS, optional organization keys with fair-use quotas, rate limiting, and
 * stateless Streamable HTTP.
 */
export interface PublicDataMcpRouteOptions {
  path: string;
  /** Rate-limit bucket prefix for organization-key traffic. */
  rateLimitScope: string;
  name: string;
  description: string;
  privacy: string;
  tools: readonly string[];
  /** Receives the bounded request, for tools that need the caller's rate-limit bucket. */
  createServer: (request: Request) => McpServer;
}

export interface PublicDataMcpRouteDependencies {
  verifyOrganization: typeof verifyDiscoveryOrgRequest;
  reserveOrganizationQuery: typeof reserveDiscoveryOrgQuery;
  /** Per-organization burst limit for keyed traffic. */
  rateLimit: typeof enforceApiRateLimit;
  /** Per-IP limit for every request; defaults to the api.mcp-ip class. */
  limitIp?: (request: Request) => Promise<McpRateLimitResult>;
}

const withCors = responseDecorator(CORS_HEADERS);

async function optionalOrganizationIdentity(
  request: Request,
  verifyOrganization: typeof verifyDiscoveryOrgRequest,
): Promise<DiscoveryOrgIdentity | null | "invalid"> {
  if (!request.headers.has("Authorization")) {
    return null;
  }
  return (await verifyOrganization(request)) ?? "invalid";
}

export function createPublicDataMcpRoute(
  options: PublicDataMcpRouteOptions,
  dependencies: PublicDataMcpRouteDependencies = {
    verifyOrganization: verifyDiscoveryOrgRequest,
    reserveOrganizationQuery: reserveDiscoveryOrgQuery,
    rateLimit: enforceApiRateLimit,
  },
) {
  // Behind the proxy request.url is the container address (0.0.0.0:8080), so
  // the advertised endpoint is always the canonical site.
  function GET(_request?: Request) {
    return withCors(
      NextResponse.json({
        name: options.name,
        description: options.description,
        endpoint: publicPageUrl(options.path),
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

  async function POST(incoming: Request) {
    // Anonymous connectors and keyed partners alike spend the per-IP budget
    // before a key lookup or body parse.
    const ipLimit = await (dependencies.limitIp ?? enforceMcpIpLimit)(incoming);
    if (!ipLimit.allowed) {
      return ipLimit.response
        ? withCors(ipLimit.response)
        : jsonRpcError(null, -32029, "Rate limit exceeded", 429);
    }
    let request: Request;
    try {
      request = await boundedPublicMcpRequest(incoming);
    } catch (error) {
      if (error instanceof PublicMcpRequestError) {
        return jsonRpcError(null, -32600, error.message, error.status);
      }
      throw error;
    }

    const [identity, envelope] = await Promise.all([
      optionalOrganizationIdentity(request, dependencies.verifyOrganization),
      requestEnvelope(request),
      logMcpUsage(request, options.path),
    ]);
    if (identity === "invalid") {
      return jsonRpcError(envelope.id, -32001, "Invalid organization key", 401);
    }
    if (envelope.batch) {
      return jsonRpcError(
        null,
        -32600,
        "Batch requests are not supported",
        400,
      );
    }

    // Organization keys keep their own per-organization burst limit; the
    // anonymous budget is the per-IP limit above, not the 10/min default.
    if (identity) {
      const rateLimit = await dependencies.rateLimit(
        request,
        `${options.rateLimitScope}:${identity.orgId}`,
      );
      if (!rateLimit.allowed && rateLimit.response) {
        return withCors(rateLimit.response);
      }
    }

    if (identity && envelope.method === "tools/call") {
      const reservation = await dependencies.reserveOrganizationQuery(
        identity.orgId,
      );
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

    const server = options.createServer(request);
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
