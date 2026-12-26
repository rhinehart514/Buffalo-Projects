import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";

import { registerCapabilityTool } from "@/adapters/mcp/capabilityTools";
import { openKernel } from "@/capabilities/all";
import { mcpJsonRpcError } from "@/lib/http/mcp";
import {
  boundedPublicMcpRequest,
  PublicMcpRequestError,
} from "@/lib/http/mcpRequest";
import { enforceApiRateLimit } from "@/services/http/requestRateLimit";

export const dynamic = "force-dynamic";

const INSTRUCTIONS =
  "What Buffalo Projects can do, each a tool. Start with find_capabilities to see what fits what you have. When you need more than one, join them with run_steps in one call. Anything that changes something in the world waits for its owner's yes.";

/** POST /api/lab/mcp: every open capability, including what keeps and acts. */
export async function POST(request: Request): Promise<Response> {
  const limit = await enforceApiRateLimit(request, undefined, { limit: 600 });
  if (!limit.allowed) {
    return limit.response;
  }
  const kernel = openKernel();
  if (kernel.list().length === 0) {
    return mcpJsonRpcError(null, -32000, "Not found", 404);
  }
  try {
    const bounded = await boundedPublicMcpRequest(request);
    const server = new McpServer(
      { name: "buffalo-projects-lab", version: "0.1.0" },
      { instructions: INSTRUCTIONS },
    );
    for (const capability of kernel.list()) {
      registerCapabilityTool(server, kernel, capability);
    }
    const transport = new WebStandardStreamableHTTPServerTransport({
      enableJsonResponse: true,
    });
    await server.connect(transport);
    return await transport.handleRequest(bounded);
  } catch (error) {
    if (error instanceof PublicMcpRequestError) {
      return mcpJsonRpcError(null, -32000, error.message, error.status);
    }
    throw error;
  }
}
