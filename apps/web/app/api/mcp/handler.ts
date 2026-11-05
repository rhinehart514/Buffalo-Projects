import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";

import {
  createDiscoveryMcpServer,
  discoveryMcpTools,
} from "@/discovery/discoveryMcpService";
import {
  reserveDiscoveryOrgQuery,
  verifyDiscoveryOrgRequest,
} from "@/discovery/discoveryOrgService";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { rateLimitResponse } from "@/lib/http/limiterVerdict";
import {
  MCP_CORS_HEADERS,
  mcpJsonRpcError,
  mcpRequestEnvelope,
} from "@/lib/http/mcp";
import {
  boundedPublicMcpRequest,
  PublicMcpRequestError,
} from "@/lib/http/mcpRequest";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import {
  httpResponse,
  jsonResponse,
  responseDecorator,
} from "@/lib/http/response";
import { enforceMcpIpLimit, type McpRateLimitResult } from "@/lib/mcpRateLimit";

// Request-scoped reads and writes only. `force-dynamic` keeps Next's
// `private, no-store` response header on every reply, which is what stops a CDN
// from ever holding one visitor's answer now that `vercel.json` no longer blanks
// out caching for the whole `/api` tree.

const RESPONSE_HEADERS = {
  "Cache-Control": CACHE_CONTROL.privateNoStore,
  "X-Content-Type-Options": "nosniff",
  ...MCP_CORS_HEADERS,
} as const;

const withHeaders = responseDecorator(RESPONSE_HEADERS);
const jsonRpcError = (
  id: string | number | null,
  code: number,
  message: string,
  status = 400,
) => mcpJsonRpcError(id, code, message, status, RESPONSE_HEADERS);

export function GET(request: Request) {
  return withHeaders(
    jsonResponse({
      name: "Buffalo Discovery MCP",
      endpoint: new URL("/api/mcp", request.url).toString(),
      transport: "MCP Streamable HTTP",
      authentication: "Bearer organization key required",
      canonicalWrites: false,
      organizationStateWrites: [
        "save_builder_search",
        "delete_saved_builder_search",
      ],
      tools: discoveryMcpTools.map((tool) => tool.name),
    }),
  );
}

export function OPTIONS() {
  return httpResponse(null, { status: 204, headers: RESPONSE_HEADERS });
}

interface DiscoveryMcpRouteDependencies {
  /** Per-IP budget checked before the key lookup or body parse. */
  limitIp: (request: Request) => Promise<McpRateLimitResult>;
  limit: typeof enforceApiRateLimit;
  verify: typeof verifyDiscoveryOrgRequest;
  reserve: typeof reserveDiscoveryOrgQuery;
  createServer: typeof createDiscoveryMcpServer;
}

export function createDiscoveryMcpPostHandler(
  overrides: Partial<DiscoveryMcpRouteDependencies> = {},
) {
  const dependencies: DiscoveryMcpRouteDependencies = {
    limitIp: enforceMcpIpLimit,
    limit: enforceApiRateLimit,
    verify: verifyDiscoveryOrgRequest,
    reserve: reserveDiscoveryOrgQuery,
    createServer: createDiscoveryMcpServer,
    ...overrides,
  };
  return async function POST(incoming: Request) {
    const ipLimit = await dependencies.limitIp(incoming);
    if (!ipLimit.allowed) {
      return ipLimit.response
        ? withHeaders(ipLimit.response)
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
      dependencies.verify(request),
      mcpRequestEnvelope(request),
    ]);
    if (!identity) {
      return jsonRpcError(envelope.id, -32001, "Unauthorized", 401);
    }
    if (envelope.batch) {
      return jsonRpcError(
        null,
        -32600,
        "Batch requests are not supported",
        400,
      );
    }

    // Per-org burst protection (keyed by org, not IP, so a shared agent runtime
    // can't be throttled by another org's traffic).
    const rateLimit = await dependencies.limit(
      request,
      `mcp:${identity.orgId}`,
    );
    const rejected = rateLimitResponse(rateLimit);
    if (rejected) {
      return withHeaders(rejected);
    }

    if (
      envelope.method === "tools/call" ||
      envelope.method === "resources/read"
    ) {
      const reservation = await dependencies.reserve(identity.orgId);
      if (!reservation.ok && reservation.reason === "quota-exceeded") {
        return jsonRpcError(
          envelope.id,
          -32002,
          "Query quota exceeded. Contact Buffalo Projects to raise your limit.",
          429,
        );
      }
      if (!reservation.ok) {
        return jsonRpcError(envelope.id, -32001, "Unauthorized", 401);
      }
    }

    const server = dependencies.createServer(identity);
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    await server.connect(transport);
    try {
      return withHeaders(await transport.handleRequest(request));
    } finally {
      await server.close();
    }
  };
}
