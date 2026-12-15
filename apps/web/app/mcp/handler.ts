import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";

import {
  createAgentMcpPostHandler,
  signInRequired,
} from "../api/agent/mcp/handler";

import { asksForToolList, leanToolListBody } from "./leanToolList";
import { createPublicMcpServer } from "./publicServer";
import { asksToSignIn } from "./signIn";

import { syncLiveEvents } from "@/events/syncLiveEvents";
import { publicJobReporting } from "@/jobs/reports/reporting";
import { mcpJsonRpcError } from "@/lib/http/mcp";
import {
  assertPublicMcpOrigin,
  boundedPublicMcpRequest,
  PublicMcpRequestError,
} from "@/lib/http/mcpRequest";
import { ipIdentifier } from "@/lib/http/rateLimit";
import { enforceMcpIpLimit, type McpRateLimitResult } from "@/lib/mcpRateLimit";
import { logMcpUsage } from "@/ops/mcpUsage";
import { PUBLIC_MCP_PATH } from "@/projectRecord/oauth";
import { getSiteUrl } from "@/utils/env";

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
interface PublicMcpRouteDependencies {
  enforceRateLimit: (request: Request) => Promise<McpRateLimitResult>;
  /** Receives the admitted request: report_job_issue spends its caller's budget. */
  createServer: (request: Request) => McpServer;
  /** A request carrying a key: the same server as /api/agent/mcp. */
  keyed: (request: Request) => Promise<Response>;
}
const defaultDependencies: PublicMcpRouteDependencies = {
  enforceRateLimit: enforceMcpIpLimit,
  keyed: createAgentMcpPostHandler(),
  // Reports share POST /api/jobs/reports' per-IP budget and store.
  createServer: (request) =>
    createPublicMcpServer({
      jobs: {
        reports: { identifier: ipIdentifier(request), ...publicJobReporting() },
      },
    }),
};

/** A key (agent or account) on /mcp gets the same server as /api/agent/mcp. */
const hasKey = (request: Request) =>
  /^Bearer bpk?_\S+$/u.test(request.headers.get("Authorization") ?? "");

export async function handlePublicMcpRequest(
  request: Request,
  overrides: Partial<PublicMcpRouteDependencies> = {},
): Promise<Response> {
  const dependencies = { ...defaultDependencies, ...overrides };
  if (hasKey(request)) {
    return dependencies.keyed(request);
  }
  let admitted: Request;
  try {
    assertPublicMcpOrigin(request);
    const rateLimit = await dependencies.enforceRateLimit(request);
    if (!rateLimit.allowed) {
      return rateLimit.response ?? failure(429, "Rate limit exceeded");
    }
    admitted = await boundedPublicMcpRequest(request);
    await logMcpUsage(admitted, "/mcp");
  } catch (error) {
    return error instanceof PublicMcpRequestError
      ? failure(error.status, error.message)
      : failure(503, "Public MCP is temporarily unavailable");
  }
  const body = await admitted
    .clone()
    .text()
    .catch(() => "");
  // sign_in without a key: the client's cue (401 + RFC 9728) to open the browser.
  const signIn = asksToSignIn(body);
  if (signIn !== false) {
    return signInRequired(getSiteUrl(), PUBLIC_MCP_PATH, signIn);
  }
  const listsTools = asksForToolList(body);
  // Only admitted requests pay for the live-events load.
  await syncLiveEvents();
  const server = dependencies.createServer(admitted);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  try {
    await server.connect(transport);
    const response = await transport.handleRequest(admitted);
    const headers = new Headers(response.headers);
    for (const [name, value] of Object.entries(RESPONSE_HEADERS)) {
      headers.set(name, value);
    }
    if (
      listsTools &&
      response.ok &&
      headers.get("Content-Type")?.includes("application/json")
    ) {
      headers.delete("Content-Length");
      return new Response(leanToolListBody(await response.text()), {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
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
      : failure(503, "Public MCP is temporarily unavailable");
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
        Location: "/chatgpt",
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
