import { NextResponse } from "next/server";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import {
  callDiscoveryMcpTool,
  discoveryMcpTools,
} from "@/services/discoveryMcpService";
import {
  reserveDiscoveryOrgQuery,
  verifyDiscoveryOrgRequest,
} from "@/services/discoveryOrgService";
import { logger } from "@/utils/logger";

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: {
    name?: string;
    arguments?: unknown;
  };
  tool?: string;
  arguments?: unknown;
}

function jsonRpcResult(id: JsonRpcRequest["id"], result: unknown) {
  return NextResponse.json({
    jsonrpc: "2.0",
    id: id ?? null,
    result,
  });
}

function jsonRpcError(
  id: JsonRpcRequest["id"],
  code: number,
  message: string,
  status = 400,
) {
  return NextResponse.json(
    {
      jsonrpc: "2.0",
      id: id ?? null,
      error: { code, message },
    },
    { status },
  );
}

export function GET() {
  return NextResponse.json({
    name: "Buffalo Discovery MCP",
    mode: "read-only-compatibility",
    canonicalWrites: false,
    tools: discoveryMcpTools,
  });
}

export async function POST(request: Request) {
  const identity = await verifyDiscoveryOrgRequest(request);
  if (!identity) {
    return jsonRpcError(null, -32001, "Unauthorized", 401);
  }

  // Per-org burst protection (keyed by org, not IP, so a shared agent runtime
  // can't be throttled by another org's traffic).
  const rateLimit = await enforceApiRateLimit(request, `mcp:${identity.orgId}`);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  let body: JsonRpcRequest;
  try {
    body = (await request.json()) as JsonRpcRequest;
  } catch {
    return jsonRpcError(null, -32700, "Invalid JSON");
  }

  try {
    if (body.method === "initialize") {
      return jsonRpcResult(body.id, {
        protocolVersion: "2024-11-05",
        serverInfo: {
          name: "buffalo-discovery",
          version: "0.1.0",
        },
        capabilities: {
          tools: {},
        },
      });
    }

    if (body.method === "tools/list") {
      return jsonRpcResult(body.id, { tools: discoveryMcpTools });
    }

    const directTool = body.tool;
    const calledTool =
      body.method === "tools/call" ? body.params?.name : directTool;
    if (!calledTool) {
      return jsonRpcError(body.id, -32601, "Unsupported MCP method");
    }

    // Billable tool calls reserve quota atomically; initialize/tools/list are
    // not billable. Re-reading in the transaction prevents concurrent calls
    // from all consuming the last available slot.
    const reservation = await reserveDiscoveryOrgQuery(identity.orgId);
    if (!reservation.ok && reservation.reason === "quota-exceeded") {
      return jsonRpcError(
        body.id,
        -32002,
        "Query quota exceeded. Contact Buffalo Projects to raise your limit.",
        429,
      );
    }
    if (!reservation.ok) {
      return jsonRpcError(body.id, -32001, "Unauthorized", 401);
    }

    const args =
      body.method === "tools/call" ? body.params?.arguments : body.arguments;
    const result = await callDiscoveryMcpTool(identity, calledTool, args);

    if (body.method === "tools/call") {
      return jsonRpcResult(body.id, {
        content: [
          {
            type: "text",
            text: JSON.stringify(result, null, 2),
          },
        ],
      });
    }

    return NextResponse.json({ result });
  } catch (err) {
    logger.error("Discovery MCP request failed:", err);
    return jsonRpcError(body.id, -32603, "MCP tool failed", 500);
  }
}
