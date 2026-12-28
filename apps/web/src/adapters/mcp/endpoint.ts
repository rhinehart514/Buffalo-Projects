import { agentCallArgsSchema } from "@buffalo/schema";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { withHostedRequestContext } from "buffalo-projects-mcp/servers";
import { z } from "zod";

import { type EventCallsPort, eventCallsFor } from "./eventCalls";
import { eventReadsFor } from "./eventReads";
import { anyEventOpen, type EventReads } from "./eventTypes";
import { asksForToolList, leanToolListBody } from "./leanToolList";
import { answerModern, answerOlderEvents } from "./modern";
import { readOpenRequest, withSecuritySchemes } from "./openCalls";
import { createPublicMcpServer, PUBLIC_MCP_SERVER_INFO } from "./publicServer";

import { agentSearches } from "@/demand/agentSearches";
import { countSearches } from "@/demand/lookedForStore";
import { searchGapsOptions } from "@/demand/publicGaps";
import { DEMAND_BUDGET_MS } from "@/demand/record";
import { publicFinds } from "@/inbox/findsRuntime";
import { publicJobReporting } from "@/jobs/reports/reporting";
import { BodyReadError, readTextBody } from "@/lib/http/body";
import { mcpJsonRpcError } from "@/lib/http/mcp";
import {
  assertPublicMcpOrigin,
  PublicMcpRequestError,
} from "@/lib/http/mcpRequest";
import { getSiteUrl } from "@/lib/siteOrigin";
import { within } from "@/lib/within";
import { logMcpRefusal, logMcpUsage } from "@/ops/mcpUsage";
import { agentJobPostingOpen } from "@/organizations/agentPosting";
import {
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
import { orderPagesOpen } from "@/projectRecord/orderPageStore";
import { scoutOpenFor } from "@/scout/gate";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import {
  enforceMcpIpLimit,
  type McpRateLimitResult,
} from "@/services/http/mcpRateLimit";
import { ipIdentifier } from "@/services/http/rateLimit";
import { enforceApiRateLimit } from "@/services/http/requestRateLimit";
import { isAgentAlertsEnabled } from "@/week/config";

/** Fifty events with long bodies fit in 256 KiB; the JSON-RPC envelope needs a little more. */
const BODY_LIMIT = 300_000;
/** Without a key nobody sends events, so a call is a short search. */
const OPEN_BODY_LIMIT = 65_536;
/** MCP messages a minute per key. Each tool call also spends from the record's own per-key budget. */
const KEY_BUDGET = 120;

const OWN_TOOL_LABEL = "your own projects, teams, handoffs and saved searches";

const HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

function failure(status: number, code: number, message: string): Response {
  return mcpJsonRpcError(null, code, message, status, HEADERS);
}

/**
 * Point the client at sign-in (RFC 9728) for the address it called, so
 * Claude, ChatGPT, Cursor and VS Code open the browser instead of asking
 * anyone to paste a key. `/api/agent/mcp` answers this to any call without a
 * live key; `/mcp` to a key that stopped working.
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

/**
 * A public caller reached for a person's own tool. Claude opens sign-in on
 * the 401 and its header and never reads the body; ChatGPT documents the same
 * challenge inside a tool result, so the body is that result.
 */
function ownToolNeedsSignIn(
  site: string,
  path: McpPath,
  call: { readonly tool: string; readonly id: string | number | null },
): Response {
  const description = `Sign in to Buffalo Projects to use ${OWN_TOOL_LABEL}`;
  const challenge = `Bearer error="invalid_token", error_description="${description}", resource_metadata="${site}${protectedResourceMetadataPath(path)}", scope="${OAUTH_SCOPES.join(" ")}"`;
  return Response.json(
    {
      jsonrpc: "2.0",
      id: call.id,
      result: {
        isError: true,
        content: [
          {
            type: "text",
            text: `${description}. It is free: your agent app opens the browser and you say yes once. Jobs, events, organizations and funding work without it.`,
          },
        ],
        _meta: { "mcp/www_authenticate": [challenge] },
      },
    },
    { status: 401, headers: { ...HEADERS, "WWW-Authenticate": challenge } },
  );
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
  maxBytes: number,
): Promise<Request | Response> {
  try {
    const body = await readTextBody(request, {
      maxBytes,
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
  /**
   * The server for a caller with no key. `listsOwnTools` names a person's own
   * tools so an app knows what sign-in opens; a server that runs a tool never
   * holds them.
   */
  createOpenServer: (request: Request, listsOwnTools: boolean) => McpServer;
  baseUrl: () => string;
  /** What can wake this key's agent, for MCP Events. */
  events: (grant: ActorGrant) => EventReads;
  /** Calls to the agent's own address; null for a key that can't have them. */
  eventCalls: (grant: ActorGrant) => EventCallsPort | null;
  /** One row per record tool called, for the person's Agents page. Never throws. */
  recordCalls: (
    grant: ActorGrant,
    calls: readonly AgentCallInput[],
  ) => Promise<void>;
  /** Adds the searches in an answered request to the day's counts. Never throws. */
  countSearches: (
    request: Request,
    body: string,
    answer: string,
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
      finds: publicFinds(ipIdentifier(request)),
      record: {
        canManage: grant.scopes === "person" || grant.scopes.includes("manage"),
        waitingCount: () => countWaiting(adminDb, grant),
        weekCursor: isAgentAlertsEnabled(),
        orderPages: orderPagesOpen(),
        agentPosting: agentJobPostingOpen(),
        scout: scoutOpenFor(grant.principalId),
      },
      searchGaps: searchGapsOptions(),
      who: grant,
    }),
  createOpenServer: (request, listsOwnTools) =>
    createPublicMcpServer({
      jobs: {
        reports: { identifier: ipIdentifier(request), ...publicJobReporting() },
      },
      finds: publicFinds(ipIdentifier(request)),
      record: listsOwnTools
        ? {
            canManage: false,
            orderPages: orderPagesOpen(),
            agentPosting: agentJobPostingOpen(),
          }
        : false,
      signedOut: true,
      searchGaps: searchGapsOptions(),
    }),
  baseUrl: getSiteUrl,
  events: (grant) => eventReadsFor(adminDb, adminAuth, grant),
  eventCalls: (grant) => eventCallsFor(adminDb, grant, new Date()),
  recordCalls: (grant, calls) =>
    recordAgentCalls(adminDb, grant, calls, new Date()),
  countSearches: (request, body, answer) =>
    countSearches(request, "agent", agentSearches(request, body, answer)),
};

const toolCallSchema = z.object({
  id: z.union([z.string(), z.number()]),
  method: z.literal("tools/call"),
  params: z.object({
    name: z.string().startsWith("buffalo."),
    arguments: agentCallArgsSchema.optional(),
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
 * The MCP over stateless Streamable HTTP. With a key it is every public tool
 * plus the key owner's project record, at `/mcp` and `/api/agent/mcp` alike.
 * With none, `/mcp` (`open`) still runs the public tools and
 * `/api/agent/mcp`, the address for a person's own work, asks to sign in.
 * Every request carries its
 * key; the tools call the site's own APIs with that key, so they act as the
 * key's owner and every gate on those APIs still applies.
 */
export function createAgentMcpPostHandler(
  overrides: Partial<AgentMcpDependencies> = {},
  { open = false }: { readonly open?: boolean } = {},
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
    if (open && incoming.headers.get("Authorization") === null) {
      return answerOpen(incoming, endpoint, started, dependencies);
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
    const request = await boundedJsonRequest(incoming, BODY_LIMIT);
    if (request instanceof Response) {
      return request;
    }

    const body = await request
      .clone()
      .text()
      .catch(() => "");
    const server = dependencies.createServer(request, grant);
    // What the usage line says the call came to; null if it never answered.
    let answered: string | null = null;
    try {
      const { response, raw } = await withHostedRequestContext(
        { token, baseUrl: dependencies.baseUrl() },
        async () => {
          const run = (sent: Request, text: string) =>
            runMcp(server, sent, text, open);
          const reads = dependencies.events(grant);
          const events = anyEventOpen(reads)
            ? { ...reads, calls: dependencies.eventCalls(grant) }
            : null;
          const modern = await answerModern(request, body, {
            run,
            serverInfo: PUBLIC_MCP_SERVER_INFO,
            events,
          });
          return modern
            ? { response: modern, raw: await modern.clone().text() }
            : ((events &&
                (await answerOlderEvents(request, body, { run, events }))) ??
                run(request, body));
        },
      );
      answered = raw;
      await dependencies
        .recordCalls(grant, answeredRecordCalls(body, raw))
        .catch(() => undefined);
      await within(
        dependencies.countSearches(request, body, raw),
        DEMAND_BUDGET_MS,
      );
      return response;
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

/** One request through the MCP transport: the response to send, and the answer as the server wrote it. */
async function runMcp(
  server: McpServer,
  request: Request,
  body: string,
  labelsSignIn: boolean,
): Promise<{ readonly response: Response; readonly raw: string }> {
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  const response = await transport.handleRequest(request);
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(HEADERS)) {
    headers.set(name, value);
  }
  const raw = await response.text();
  let answer = raw;
  if (response.ok && asksForToolList(body)) {
    // A lean tool list: agents pay for it every turn.
    answer = leanToolListBody(raw);
    if (labelsSignIn) {
      answer = withSecuritySchemes(answer);
    }
    headers.delete("Content-Length");
  }
  return {
    response: new Response(answer, {
      status: response.status,
      statusText: response.statusText,
      headers,
    }),
    raw,
  };
}

/** A caller with no key on `/mcp`: public tools run, a person's own ask to sign in. */
async function answerOpen(
  incoming: Request,
  endpoint: string,
  started: number,
  dependencies: AgentMcpDependencies,
): Promise<Response> {
  const request = await boundedJsonRequest(incoming, OPEN_BODY_LIMIT);
  if (request instanceof Response) {
    return request;
  }
  const body = await request.clone().text();
  const { ownCall, toolCalls } = readOpenRequest(body);
  if (ownCall) {
    logMcpRefusal(incoming, endpoint, "no-key", ownCall.tool);
    return ownToolNeedsSignIn(
      dependencies.baseUrl(),
      mcpPathOf(incoming.url),
      ownCall,
    );
  }
  // The rate limit counts requests, so a batch can't carry many calls past it.
  if (toolCalls > 1) {
    return failure(400, -32600, "Without a key, send one tool call at a time");
  }
  const server = dependencies.createOpenServer(request, toolCalls === 0);
  let answered: string | null = null;
  try {
    const run = (sent: Request, text: string) =>
      runMcp(server, sent, text, true);
    const modern = await answerModern(request, body, {
      run,
      serverInfo: PUBLIC_MCP_SERVER_INFO,
      events: null,
    });
    const { response, raw } = modern
      ? { response: modern, raw: await modern.clone().text() }
      : await run(request, body);
    answered = raw;
    await within(
      dependencies.countSearches(request, body, raw),
      DEMAND_BUDGET_MS,
    );
    return response;
  } finally {
    await logMcpUsage(request, endpoint, {
      principalId: null,
      body,
      answer: answered,
      ms: Date.now() - started,
    });
    await server.close();
  }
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
