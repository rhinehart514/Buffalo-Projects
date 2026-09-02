import { randomUUID } from "node:crypto";
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import {
  buffaloMcpPackage,
  createBuffaloMcpServer,
  withHostedRequestContext,
} from "./index.js";
import { bearerToken } from "./security.js";

const SESSION_HEADER = "mcp-session-id";
const MCP_PATH = "/mcp";
const HEALTH_PATH = "/health";

/**
 * One MCP server + transport per live session. The Streamable-HTTP transport is
 * stateful: the client gets an `mcp-session-id` on initialize and replays it on
 * every subsequent POST/GET/DELETE. Each session carries its own builder token
 * (resolved from the Authorization header at initialize time), so a single HTTP
 * process can serve more than one builder without crossing credentials.
 */
interface Session {
  transport: StreamableHTTPServerTransport;
  /**
   * The builder credentials this session authenticated with. Re-applied to the
   * async context on every request for the session so tool handlers resolve the
   * right builder even though the SDK owns the request lifecycle.
   */
  token: string | undefined;
  baseUrl: string | undefined;
}

const sessions = new Map<string, Session>();

/**
 * Extract the builder token from an incoming request. Mirrors the stdio model
 * (a Buffalo API key, `bp_...`, forwarded as a Bearer token to the hosted API),
 * just sourced per-request instead of per-process. Falls back to the process
 * `BUFFALO_TOKEN` so a single-tenant HTTP deployment behaves like stdio.
 */
function tokenFromRequest(req: IncomingMessage): string | undefined {
  return (
    bearerToken(req.headers["authorization"]) ?? process.env["BUFFALO_TOKEN"]
  );
}

function baseUrlOverride(): string | undefined {
  return process.env["BUFFALO_BASE_URL"];
}

function sessionIdFromRequest(req: IncomingMessage): string | undefined {
  const header = req.headers[SESSION_HEADER];
  return Array.isArray(header) ? header[0] : header;
}

async function readJsonBody(req: IncomingMessage): Promise<object | undefined> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  if (chunks.length === 0) {
    return undefined;
  }
  const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if (!parsed || typeof parsed !== "object") {
    throw new SyntaxError("MCP request body must be a JSON object or batch");
  }
  return parsed;
}

function writeJson(
  res: ServerResponse,
  status: number,
  body: Record<string, unknown>,
): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

function jsonRpcError(
  res: ServerResponse,
  status: number,
  code: number,
  message: string,
): void {
  writeJson(res, status, {
    jsonrpc: "2.0",
    error: { code, message },
    id: null,
  });
}

/**
 * Stand up a fresh MCP server + transport for a new session and register it by
 * the session id the SDK assigns at initialize. The session is torn down when
 * the transport closes (client DELETE, disconnect, or server shutdown).
 */
async function openSession(
  token: string | undefined,
  baseUrl: string | undefined,
): Promise<Session> {
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: () => randomUUID(),
    onsessioninitialized: (sessionId) => {
      sessions.set(sessionId, { transport, token, baseUrl });
    },
  });

  transport.onclose = () => {
    if (transport.sessionId) {
      sessions.delete(transport.sessionId);
    }
  };

  const server = createBuffaloMcpServer();
  await server.connect(transport);
  return { transport, token, baseUrl };
}

async function handleMcpRequest(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const token = tokenFromRequest(req);
  const baseUrl = baseUrlOverride();

  // Every hosted tool needs a builder token. Reject unauthenticated requests
  // before any MCP work — the HTTP path must not be weaker than stdio, where a
  // missing token already blocks all hosted tools.
  if (!token) {
    jsonRpcError(
      res,
      401,
      -32001,
      "Missing builder credentials. Send Authorization: Bearer bp_... (a Buffalo Projects API key) or set BUFFALO_TOKEN on the server.",
    );
    return;
  }

  if (req.method === "GET") {
    // Server→client SSE channel. Requires an established session.
    const sessionId = sessionIdFromRequest(req);
    const session = sessionId ? sessions.get(sessionId) : undefined;
    if (!session) {
      jsonRpcError(res, 400, -32000, "Unknown or missing MCP session id.");
      return;
    }
    await withHostedRequestContext({ token: session.token, baseUrl }, () =>
      session.transport.handleRequest(req, res),
    );
    return;
  }

  if (req.method === "DELETE") {
    const sessionId = sessionIdFromRequest(req);
    const session = sessionId ? sessions.get(sessionId) : undefined;
    if (!session) {
      jsonRpcError(res, 400, -32000, "Unknown or missing MCP session id.");
      return;
    }
    await withHostedRequestContext({ token: session.token, baseUrl }, () =>
      session.transport.handleRequest(req, res),
    );
    return;
  }

  if (req.method !== "POST") {
    jsonRpcError(res, 405, -32000, "Method not allowed.");
    return;
  }

  let parsedBody: unknown;
  try {
    parsedBody = await readJsonBody(req);
  } catch {
    jsonRpcError(res, 400, -32700, "Invalid JSON body.");
    return;
  }

  const sessionId = sessionIdFromRequest(req);
  const existing = sessionId ? sessions.get(sessionId) : undefined;

  // Init vs subsequent: an initialize request opens a new session; everything
  // else must carry a known session id.
  if (existing) {
    await withHostedRequestContext({ token: existing.token, baseUrl }, () =>
      existing.transport.handleRequest(req, res, parsedBody),
    );
    return;
  }

  if (!isInitializeRequest(parsedBody)) {
    jsonRpcError(
      res,
      400,
      -32000,
      "No valid MCP session id for a non-initialize request.",
    );
    return;
  }

  const session = await openSession(token, baseUrl);
  await withHostedRequestContext({ token, baseUrl }, () =>
    session.transport.handleRequest(req, res, parsedBody),
  );
}

interface BuffaloHttpRequestListenerDependencies {
  handleMcp?: (req: IncomingMessage, res: ServerResponse) => Promise<void>;
  logError?: (message: string, error: unknown) => void;
}

function logStandaloneMcpError(message: string, error: unknown): void {
  // eslint-disable-next-line no-console
  console.error(message, error);
}

/**
 * Build the standalone adapter's HTTP boundary.
 *
 * The injected handler keeps transport tests at the real HTTP response seam.
 * Production failures are logged locally, while the client receives a fixed
 * message that cannot disclose upstream responses, credentials, or storage.
 */
export function createBuffaloHttpRequestListener({
  handleMcp = handleMcpRequest,
  logError = logStandaloneMcpError,
}: BuffaloHttpRequestListenerDependencies = {}) {
  return (req: IncomingMessage, res: ServerResponse): void => {
    const url = new URL(
      req.url ?? "/",
      `http://${req.headers.host ?? "localhost"}`,
    );

    if (url.pathname === HEALTH_PATH && req.method === "GET") {
      writeJson(res, 200, {
        ok: true,
        server: buffaloMcpPackage.name,
        transport: "streamable-http",
        activeSessions: sessions.size,
      });
      return;
    }

    if (url.pathname === MCP_PATH) {
      void handleMcp(req, res).catch((error) => {
        logError("Standalone MCP request failed:", error);
        if (!res.headersSent) {
          jsonRpcError(res, 500, -32603, "MCP request failed.");
        } else {
          res.end();
        }
      });
      return;
    }

    jsonRpcError(res, 404, -32601, "Not found.");
  };
}

/**
 * Start the Streamable-HTTP MCP server.
 *
 * Endpoints:
 *   - POST   /mcp     client→server JSON-RPC (initialize opens a session)
 *   - GET    /mcp     server→client SSE stream for an established session
 *   - DELETE /mcp     explicit session teardown
 *   - GET    /health  liveness probe (external MCP is load-bearing — health-check it)
 *
 * Auth: each request must carry Authorization: Bearer bp_... (a Buffalo API
 * key), or the server must have BUFFALO_TOKEN set for single-tenant use. The
 * token is bound to the session and forwarded to the hosted /api/builder/*
 * endpoints exactly as the stdio server does — auth is not weakened.
 */
export async function runHttpServer(): Promise<Server> {
  const port = Number.parseInt(process.env["PORT"] ?? "3334", 10);
  const host = process.env["HOST"] ?? "127.0.0.1";

  const httpServer = createServer(createBuffaloHttpRequestListener());

  await new Promise<void>((resolve) => {
    httpServer.listen(port, host, resolve);
  });

  const address = httpServer.address();
  const boundPort =
    address && typeof address !== "string" ? address.port : port;
  // eslint-disable-next-line no-console
  console.error(
    `[${buffaloMcpPackage.name}] Streamable-HTTP transport listening on http://${host}:${boundPort}${MCP_PATH} (health: ${HEALTH_PATH})`,
  );

  const shutdown = () => {
    for (const session of sessions.values()) {
      void session.transport.close();
    }
    sessions.clear();
    httpServer.close();
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  return httpServer;
}
