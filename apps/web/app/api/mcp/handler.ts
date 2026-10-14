import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { NextResponse } from "next/server";
import { z } from "zod";

import {
  boundedPublicMcpRequest,
  PublicMcpRequestError,
} from "../../mcp/requestSecurity";

import { enforceMcpIpLimit, type McpRateLimitResult } from "@/lib/mcpRateLimit";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import {
  createDiscoveryMcpServer,
  discoveryMcpTools,
} from "@/services/discoveryMcpService";
import {
  reserveDiscoveryOrgQuery,
  verifyDiscoveryOrgRequest,
} from "@/services/discoveryOrgService";

// Request-scoped reads and writes only. `force-dynamic` keeps Next's
// `private, no-store` response header on every reply, which is what stops a CDN
// from ever holding one visitor's answer now that `vercel.json` no longer blanks
// out caching for the whole `/api` tree.

const RESPONSE_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Authorization, Content-Type, MCP-Protocol-Version, MCP-Session-Id",
  "Access-Control-Expose-Headers": "MCP-Session-Id",
} as const;

function withHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(RESPONSE_HEADERS)) {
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
  status = 400,
) {
  return withHeaders(
    NextResponse.json(
      { jsonrpc: "2.0", id, error: { code, message } },
      { status },
    ),
  );
}

const envelopeSchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    method: z.string().optional(),
  })
  .passthrough();

async function requestEnvelope(request: Request) {
  try {
    const value: unknown = await request.clone().json();
    if (Array.isArray(value)) {
      return { id: null, method: null, batch: true };
    }
    const parsed = envelopeSchema.safeParse(value);
    if (!parsed.success) {
      return { id: null, method: null, batch: false };
    }
    return {
      id: parsed.data.id ?? null,
      method: parsed.data.method ?? null,
      batch: false,
    };
  } catch {
    return { id: null, method: null, batch: false };
  }
}

export function GET(request: Request) {
  return withHeaders(
    NextResponse.json({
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
  return new Response(null, { status: 204, headers: RESPONSE_HEADERS });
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
      requestEnvelope(request),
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
    if (!rateLimit.allowed && rateLimit.response) {
      return withHeaders(rateLimit.response);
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
