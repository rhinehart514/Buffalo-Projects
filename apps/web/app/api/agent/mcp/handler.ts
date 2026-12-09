import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import {
  createBuffaloMcpServer,
  createProjectRecordMcpServer,
  withHostedRequestContext,
} from "buffalo-projects-mcp/servers";

import { BodyReadError, readTextBody } from "@/lib/http/body";
import { mcpJsonRpcError } from "@/lib/http/mcp";
import {
  assertPublicMcpOrigin,
  PublicMcpRequestError,
} from "@/lib/http/mcpRequest";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { enforceMcpIpLimit, type McpRateLimitResult } from "@/lib/mcpRateLimit";
import type { ActorGrant } from "@/projectRecord/core";
import {
  authenticateRecord,
  projectRecordEnabledFor,
} from "@/projectRecord/http";
import {
  OAUTH_SCOPES,
  PROTECTED_RESOURCE_METADATA_PATH,
} from "@/projectRecord/oauth";
import { getSiteUrl } from "@/utils/env";

/** Fifty events with long bodies fit in 256 KiB; the JSON-RPC envelope needs a little more. */
const BODY_LIMIT = 300_000;
/** MCP messages a minute per key. Each tool call also spends from the record's own per-key budget. */
const KEY_BUDGET = 120;

const HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

function failure(status: number, code: number, message: string): Response {
  return mcpJsonRpcError(null, code, message, status, HEADERS);
}

/**
 * No key: point the client at sign-in (RFC 9728), so Claude, ChatGPT, Cursor
 * and VS Code open the browser instead of asking anyone to paste a key.
 */
function unauthorized(site: string): Response {
  const response = failure(
    401,
    -32001,
    `Not signed in. Add ${site}/api/agent/mcp to your agent app as a remote MCP server and it opens the browser to sign in (OAuth). Or send Authorization: Bearer bpk_... (an agent key) or Bearer bp_... (your account key); make one at ${site}/app/settings#agents. A key that stopped working was revoked: sign in again.`,
  );
  response.headers.set(
    "WWW-Authenticate",
    `Bearer realm="buffalo-projects", resource_metadata="${site}${PROTECTED_RESOURCE_METADATA_PATH}", scope="${OAUTH_SCOPES.join(" ")}"`,
  );
  return response;
}

/** Only a key opens this door, never a signed-in browser's cookie. */
function keyFrom(request: Request): string | null {
  const match = /^Bearer (bpk?_\S+)$/u.exec(
    request.headers.get("Authorization") ?? "",
  );
  return match?.[1] ?? null;
}

/** The SDK gets a bounded UTF-8 body, or the caller gets why not. */
async function boundedJsonRequest(
  request: Request,
): Promise<Request | Response> {
  try {
    const body = await readTextBody(request, {
      maxBytes: BODY_LIMIT,
      requireJson: true,
      requireBody: true,
      fatalUtf8: true,
      cancelFailure: "propagate",
    });
    return new Request(request.url, {
      method: request.method,
      headers: request.headers,
      signal: request.signal,
      body,
    });
  } catch (error) {
    const kind = error instanceof BodyReadError ? error.kind : null;
    return kind === "too-large"
      ? failure(413, -32600, "MCP request body is too large")
      : kind === "content-type"
        ? failure(415, -32600, "Send application/json")
        : failure(400, -32600, "Send one JSON-RPC message as UTF-8 JSON");
  }
}

export interface AgentMcpDependencies {
  limitIp: (request: Request) => Promise<McpRateLimitResult>;
  limit: typeof enforceApiRateLimit;
  authenticate: (request: Request) => Promise<ActorGrant | null>;
  recordOpenFor: (principalId: string) => boolean;
  /** An agent key gets the record; an account key gets its account tools, plus the record when open. */
  createServer: (key: KeyKind, recordOpen: boolean) => McpServer;
  baseUrl: () => string;
}

type KeyKind = "agent" | "account";

function serverFor(key: KeyKind, recordOpen: boolean): McpServer {
  return key === "agent"
    ? createProjectRecordMcpServer()
    : createBuffaloMcpServer({
        localTools: false,
        projectRecord: recordOpen,
        stateless: true,
      });
}

const defaultDependencies: AgentMcpDependencies = {
  limitIp: enforceMcpIpLimit,
  limit: enforceApiRateLimit,
  authenticate: (request) => authenticateRecord(request),
  recordOpenFor: (principalId) => projectRecordEnabledFor(principalId),
  createServer: serverFor,
  baseUrl: getSiteUrl,
};

/**
 * The builder MCP over stateless Streamable HTTP. Every request carries its
 * key; the tools call the site's own APIs with that key, so they act as the
 * key's owner and every gate on those APIs still applies.
 */
export function createAgentMcpPostHandler(
  overrides: Partial<AgentMcpDependencies> = {},
) {
  const dependencies = { ...defaultDependencies, ...overrides };
  return async function POST(incoming: Request): Promise<Response> {
    try {
      assertPublicMcpOrigin(incoming);
    } catch (error) {
      if (error instanceof PublicMcpRequestError) {
        return failure(error.status, -32600, error.message);
      }
      throw error;
    }
    const ipLimit = await dependencies.limitIp(incoming);
    if (!ipLimit.allowed) {
      return ipLimit.response ?? failure(429, -32029, "Rate limit exceeded");
    }
    // The key is checked before the body is read.
    const token = keyFrom(incoming);
    const grant = token
      ? await dependencies.authenticate(incoming).catch(() => null)
      : null;
    if (!token || !grant || grant.actor.kind !== "agent") {
      return unauthorized(dependencies.baseUrl());
    }
    const key: KeyKind = token.startsWith("bpk_") ? "agent" : "account";
    const keyLimit = await dependencies.limit(
      incoming,
      `agent-mcp-key:${grant.actor.keyId}`,
      { limit: KEY_BUDGET },
    );
    if (!keyLimit.allowed) {
      return keyLimit.response ?? failure(429, -32029, "Rate limit exceeded");
    }
    const recordOpen = dependencies.recordOpenFor(grant.principalId);
    if (!recordOpen && key === "agent") {
      return failure(
        403,
        -32003,
        `The key works, but the project record isn't open for this account yet, so there is nothing to read. Connect again once it opens; until then the public Buffalo record (jobs, events, organizations, funding) needs no sign-in at ${dependencies.baseUrl()}/mcp.`,
      );
    }
    const request = await boundedJsonRequest(incoming);
    if (request instanceof Response) {
      return request;
    }

    const server = dependencies.createServer(key, recordOpen);
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    try {
      await server.connect(transport);
      const response = await withHostedRequestContext(
        { token, baseUrl: dependencies.baseUrl() },
        () => transport.handleRequest(request),
      );
      const headers = new Headers(response.headers);
      for (const [name, value] of Object.entries(HEADERS)) {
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
  };
}

/** No session and no server stream: GET and DELETE are refused, as the transport spec allows. */
export function agentMcpMethodNotAllowed(request: Request): Response {
  try {
    assertPublicMcpOrigin(request);
  } catch (error) {
    if (error instanceof PublicMcpRequestError) {
      return failure(error.status, -32600, error.message);
    }
    throw error;
  }
  const response = failure(405, -32000, "Method not allowed.");
  response.headers.set("Allow", "POST");
  return response;
}
