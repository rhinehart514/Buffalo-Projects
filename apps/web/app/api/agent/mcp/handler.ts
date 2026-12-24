import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { withHostedRequestContext } from "buffalo-projects-mcp/servers";
import { z } from "zod";

import { asksForToolList, leanToolListBody } from "../../../mcp/leanToolList";
import { createPublicMcpServer } from "../../../mcp/publicServer";

import { syncLiveEvents } from "@/events/syncLiveEvents";
import { publicJobReporting } from "@/jobs/reports/reporting";
import { BodyReadError, readTextBody } from "@/lib/http/body";
import { mcpJsonRpcError } from "@/lib/http/mcp";
import {
  assertPublicMcpOrigin,
  PublicMcpRequestError,
} from "@/lib/http/mcpRequest";
import { logMcpRefusal, logMcpUsage } from "@/ops/mcpUsage";
import {
  callArgsSchema,
  recordAgentCalls,
  type AgentCallInput,
} from "@/projectRecord/agentCallStore";
import type { ActorGrant } from "@/projectRecord/core";
import { countWaiting } from "@/projectRecord/handoffStore";
import { authenticateRecord } from "@/projectRecord/http";
import {
  mcpPathOf,
  OAUTH_SCOPES,
  protectedResourceMetadataPath,
  type McpPath,
} from "@/projectRecord/oauth";
import { adminDb } from "@/services/firebaseAdmin";
import {
  enforceMcpIpLimit,
  type McpRateLimitResult,
} from "@/services/http/mcpRateLimit";
import { ipIdentifier } from "@/services/http/rateLimit";
import { enforceApiRateLimit } from "@/services/http/requestRateLimit";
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
 * No key: point the client at sign-in (RFC 9728) for the address it called,
 * so Claude, ChatGPT, Cursor and VS Code open the browser instead of asking
 * anyone to paste a key. Both addresses answer this to any call without a live key.
 */
export function signInRequired(
  site: string,
  path: McpPath,
  id: string | number | null = null,
): Response {
  const response = mcpJsonRpcError(
    id,
    -32001,
    `Not signed in. Add ${site}${path} to your agent app as a remote MCP server and it opens the browser to sign in (OAuth). Or send Authorization: Bearer bpk_... (an agent key) or Bearer bp_... (your account key); make one at ${site}/agents. A key that stopped working was revoked: sign in again.`,
    401,
    HEADERS,
  );
  response.headers.set(
    "WWW-Authenticate",
    `Bearer realm="buffalo-projects", resource_metadata="${site}${protectedResourceMetadataPath(path)}", scope="${OAUTH_SCOPES.join(" ")}"`,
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
  /** Agent keys and account keys both get the public tools and the project record. */
  createServer: (request: Request, grant: ActorGrant) => McpServer;
  baseUrl: () => string;
  /** One row per record tool called, for the person's Agents page. Never throws. */
  recordCalls: (
    grant: ActorGrant,
    calls: readonly AgentCallInput[],
  ) => Promise<void>;
}

const defaultDependencies: AgentMcpDependencies = {
  limitIp: enforceMcpIpLimit,
  limit: enforceApiRateLimit,
  authenticate: (request) => authenticateRecord(request),
  createServer: (request, grant) =>
    createPublicMcpServer({
      jobs: {
        reports: { identifier: ipIdentifier(request), ...publicJobReporting() },
      },
      record: {
        canManage: grant.scopes === "person" || grant.scopes.includes("manage"),
        waitingCount: () => countWaiting(adminDb, grant),
      },
    }),
  baseUrl: getSiteUrl,
  recordCalls: (grant, calls) =>
    recordAgentCalls(adminDb, grant, calls, new Date()),
};

const toolCallSchema = z.object({
  id: z.union([z.string(), z.number()]),
  method: z.literal("tools/call"),
  params: z.object({
    name: z.string().startsWith("buffalo."),
    arguments: callArgsSchema.optional(),
  }),
});
const answerSchema = z.object({
  id: z.union([z.string(), z.number(), z.null()]),
  error: z.unknown().optional(),
  result: z.object({ isError: z.boolean().optional() }).loose().optional(),
});

const batchSchema = z.union([z.array(z.unknown()), z.unknown()]);

/**
 * The record tools a request called, each matched to its answer: whether it
 * went through. Public tools (jobs, events) touch no one's record and are
 * left to the usage log.
 */
export function answeredRecordCalls(
  body: string,
  answer: string,
): AgentCallInput[] {
  let sent: unknown[];
  let got: unknown[];
  try {
    const a = batchSchema.parse(JSON.parse(body));
    const b = batchSchema.parse(JSON.parse(answer));
    sent = Array.isArray(a) ? a : [a];
    got = Array.isArray(b) ? b : [b];
  } catch {
    return [];
  }
  const answers = new Map<string | number, z.infer<typeof answerSchema>>();
  for (const message of got) {
    const parsed = answerSchema.safeParse(message);
    if (parsed.success && parsed.data.id !== null) {
      answers.set(parsed.data.id, parsed.data);
    }
  }
  return sent.flatMap((message) => {
    const call = toolCallSchema.safeParse(message);
    if (!call.success) {
      return [];
    }
    const reply = answers.get(call.data.id);
    return [
      {
        tool: call.data.params.name,
        args: call.data.params.arguments ?? {},
        ok: Boolean(
          reply && reply.error === undefined && !reply.result?.isError,
        ),
      },
    ];
  });
}

/**
 * The MCP for a caller with a key, over stateless Streamable HTTP: every
 * public tool plus the key owner's project record, at `/mcp` and at
 * `/api/agent/mcp` alike. Every request carries its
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
    const started = Date.now();
    const endpoint = new URL(incoming.url).pathname;
    const ipLimit = await dependencies.limitIp(incoming);
    if (!ipLimit.allowed) {
      logMcpRefusal(incoming, endpoint, "rate-limit");
      return ipLimit.response ?? failure(429, -32029, "Rate limit exceeded");
    }
    // The key is checked before the body is read.
    const token = keyFrom(incoming);
    const grant = token
      ? await dependencies.authenticate(incoming).catch(() => null)
      : null;
    if (!token || !grant || grant.actor.kind !== "agent") {
      logMcpRefusal(incoming, endpoint, token ? "bad-key" : "no-key");
      return signInRequired(dependencies.baseUrl(), mcpPathOf(incoming.url));
    }
    const keyLimit = await dependencies.limit(
      incoming,
      `agent-mcp-key:${grant.actor.keyId}`,
      { limit: KEY_BUDGET },
    );
    if (!keyLimit.allowed) {
      logMcpRefusal(incoming, endpoint, "rate-limit");
      return keyLimit.response ?? failure(429, -32029, "Rate limit exceeded");
    }
    const request = await boundedJsonRequest(incoming);
    if (request instanceof Response) {
      return request;
    }

    // Only signed-in requests pay for the live events and Organizations load.
    await syncLiveEvents();
    const body = await request
      .clone()
      .text()
      .catch(() => "");
    const server = dependencies.createServer(request, grant);
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    // What the usage line says the call came to; null if it never answered.
    let answered: string | null = null;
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
      const raw = await response.text();
      answered = raw;
      // A lean tool list: agents pay for it every turn.
      const answer =
        response.ok && asksForToolList(body) ? leanToolListBody(raw) : raw;
      if (answer !== raw) {
        headers.delete("Content-Length");
      }
      await dependencies
        .recordCalls(grant, answeredRecordCalls(body, answer))
        .catch(() => undefined);
      return new Response(answer, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    } finally {
      await logMcpUsage(request, endpoint, {
        principalId: grant.principalId,
        body,
        answer: answered,
        ms: Date.now() - started,
      });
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
