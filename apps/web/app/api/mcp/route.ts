import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { NextResponse } from "next/server";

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
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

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

async function requestEnvelope(request: Request) {
  try {
    const body = (await request.clone().json()) as Record<string, unknown>;
    const rawId = body["id"];
    return {
      id: typeof rawId === "string" || typeof rawId === "number" ? rawId : null,
      method: typeof body["method"] === "string" ? body["method"] : null,
    };
  } catch {
    return { id: null, method: null };
  }
}

export function GET(request?: Request) {
  return withHeaders(
    NextResponse.json({
      name: "Buffalo Discovery MCP",
      endpoint: request
        ? new URL("/api/mcp", request.url).toString()
        : "https://buffaloprojects.com/api/mcp",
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

export async function POST(request: Request) {
  const [identity, envelope] = await Promise.all([
    verifyDiscoveryOrgRequest(request),
    requestEnvelope(request),
  ]);
  if (!identity) {
    return jsonRpcError(envelope.id, -32001, "Unauthorized", 401);
  }

  // Per-org burst protection (keyed by org, not IP, so a shared agent runtime
  // can't be throttled by another org's traffic).
  const rateLimit = await enforceApiRateLimit(request, `mcp:${identity.orgId}`);
  if (!rateLimit.allowed && rateLimit.response) {
    return withHeaders(rateLimit.response);
  }

  if (
    envelope.method === "tools/call" ||
    envelope.method === "resources/read"
  ) {
    const reservation = await reserveDiscoveryOrgQuery(identity.orgId);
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

  const server = createDiscoveryMcpServer(identity);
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
}
