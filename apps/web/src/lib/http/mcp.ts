import { jsonResponse, responseDecorator } from "./response";

export const MCP_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Authorization, Content-Type, MCP-Protocol-Version, MCP-Session-Id",
  "Access-Control-Expose-Headers": "MCP-Session-Id",
} as const;

export function mcpJsonRpcError(
  id: string | number | null,
  code: number,
  message: string,
  status: number,
  headers: HeadersInit = MCP_CORS_HEADERS,
): Response {
  return responseDecorator(headers)(
    jsonResponse({ jsonrpc: "2.0", id, error: { code, message } }, { status }),
  );
}

/**
 * The Jobs and Events endpoints folded into /mcp on December 10, 2026. A 308
 * keeps the method and body, so a client that saved the old URL still gets
 * its answer; the query (a listing's `via`) carries over. Relative, because
 * behind App Hosting request.url carries the container's internal host.
 */
export function movedToPublicMcp(request: Request): Response {
  const { search } = new URL(request.url);
  return new Response(null, {
    status: 308,
    headers: { ...MCP_CORS_HEADERS, Location: `/mcp${search}` },
  });
}

/** CORS preflights can't follow a redirect, so they're answered here. */
export function publicMcpPreflight(): Response {
  return new Response(null, { status: 204, headers: MCP_CORS_HEADERS });
}
