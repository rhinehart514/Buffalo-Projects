import {
  type AgentMcpDependencies,
  createAgentMcpPostHandler,
} from "../api/agent/mcp/handler";

import { mcpJsonRpcError } from "@/lib/http/mcp";
import {
  assertPublicMcpOrigin,
  PublicMcpRequestError,
} from "@/lib/http/mcpRequest";

const RESPONSE_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

function failure(status: number, message: string): Response {
  return mcpJsonRpcError(null, -32000, message, status, RESPONSE_HEADERS);
}
function methodNotAllowed(): Response {
  return failure(405, "Method not allowed.");
}

const signedIn = createAgentMcpPostHandler();

/**
 * Every call needs an account (12/15): /mcp is the signed-in server, the same
 * one /api/agent/mcp answers. Without a key it answers 401 with this
 * address's sign-in (RFC 9728), so an MCP client opens the browser as soon
 * as the server is added, before it lists a single tool.
 */
export function handlePublicMcpRequest(
  request: Request,
  overrides?: Partial<AgentMcpDependencies>,
): Promise<Response> {
  return overrides
    ? createAgentMcpPostHandler(overrides)(request)
    : signedIn(request);
}

function guardedMethodResponse(
  request: Request | undefined,
  options: boolean,
): Response {
  try {
    if (request) {
      assertPublicMcpOrigin(request);
    }
    return options
      ? new Response(null, {
          status: 204,
          headers: { ...RESPONSE_HEADERS, Allow: "POST, OPTIONS" },
        })
      : methodNotAllowed();
  } catch (error) {
    return error instanceof PublicMcpRequestError
      ? failure(error.status, error.message)
      : failure(503, "Buffalo Projects MCP is temporarily unavailable");
  }
}
/** A person who opens the server URL in a browser gets setup steps; MCP clients still get 405. */
function wantsSetupPage(request: Request | undefined): request is Request {
  const accept = request?.headers.get("Accept") ?? "";
  return accept.includes("text/html") && !accept.includes("text/event-stream");
}
export function getPublicMcpResponse(request?: Request): Response {
  if (wantsSetupPage(request) && request.headers.get("Origin") === null) {
    return new Response(null, {
      status: 303,
      headers: {
        ...RESPONSE_HEADERS,
        // Relative: behind App Hosting, request.url carries the container's
        // internal host (0.0.0.0:8080), not the public one.
        Location: "/developers#chatgpt",
      },
    });
  }
  return guardedMethodResponse(request, false);
}
export function deletePublicMcpResponse(request?: Request): Response {
  return guardedMethodResponse(request, false);
}
export function optionsPublicMcpResponse(request?: Request): Response {
  return guardedMethodResponse(request, true);
}
