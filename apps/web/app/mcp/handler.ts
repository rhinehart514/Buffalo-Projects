import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";

import { createPublicNetworkMcpServer } from "./publicNetwork";

import { enforceApiRateLimit } from "@/middleware/rateLimit";

const RESPONSE_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

function methodNotAllowed(): Response {
  return Response.json(
    {
      jsonrpc: "2.0",
      error: { code: -32000, message: "Method not allowed." },
      id: null,
    },
    { status: 405, headers: RESPONSE_HEADERS },
  );
}

interface PublicMcpRouteDependencies {
  enforceRateLimit: typeof enforceApiRateLimit;
  createServer: () => McpServer;
}

const defaultDependencies: PublicMcpRouteDependencies = {
  enforceRateLimit: enforceApiRateLimit,
  createServer: createPublicNetworkMcpServer,
};

export async function handlePublicMcpRequest(
  request: Request,
  dependencies: PublicMcpRouteDependencies = defaultDependencies,
): Promise<Response> {
  const rateLimit = await dependencies.enforceRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const server = dependencies.createServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  try {
    await server.connect(transport);
    const response = await transport.handleRequest(request);
    const headers = new Headers(response.headers);
    for (const [name, value] of Object.entries(RESPONSE_HEADERS)) {
      headers.set(name, value);
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  } finally {
    await server.close();
  }
}

export function getPublicMcpResponse(): Response {
  return methodNotAllowed();
}

export function deletePublicMcpResponse(): Response {
  return methodNotAllowed();
}

export function optionsPublicMcpResponse(): Response {
  return new Response(null, {
    status: 204,
    headers: {
      ...RESPONSE_HEADERS,
      Allow: "POST, OPTIONS",
    },
  });
}
