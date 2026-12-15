import { createHmac } from "node:crypto";

import { z } from "zod";

import { createConfiguredProcessSalt } from "@/lib/configuredProcessSalt";
import { ipIdentifier } from "@/lib/http/rateLimit";

const mcpUsageSalt = createConfiguredProcessSalt("JOB_REPORT_IP_SALT");

/** Our own tools name themselves in this header. It labels logs, grants nothing. */
const FIRST_PARTY_CLIENT_HEADER = "x-buffalo-client";

/**
 * One structured log line per JSON-RPC request to a public MCP endpoint, so
 * usage can be split by caller and client instead of read off request counts.
 * Logs the method, tool name, the client's self-reported name and version,
 * and a keyed hash of the caller's rate-limit bucket. Tool arguments and the
 * raw address are never logged. `pnpm mcp:usage` reads these lines back.
 *
 * `via` is the listing that sent the caller: each directory entry points at
 * `/mcp?via=<listing>`, so usage can be credited to the listing it came from.
 * Only short lowercase slugs are kept; anything else is recorded as null.
 *
 * `firstParty` is the name our own tools send in FIRST_PARTY_CLIENT_HEADER,
 * so their traffic is never read as outside usage. App Hosting replaces every user agent with "Google", so the
 * user agent can't tell callers apart there.
 */
export const MCP_USAGE_LOG_PREFIX = "[mcp-usage]";

export interface McpUsageEvent {
  endpoint: string;
  method: string;
  tool: string | null;
  client: string | null;
  clientVersion: string | null;
  userAgent: string | null;
  caller: string;
  firstParty: string | null;
  via: string | null;
}

type McpUsageContext = Omit<
  McpUsageEvent,
  "method" | "tool" | "client" | "clientVersion"
>;

const clipped = (max: number) =>
  z
    .string()
    .min(1)
    .transform((value) => value.slice(0, max));

// Notifications carry no id and responses carry no method; neither is logged.
const RequestMessageSchema = z.object({
  id: z.union([z.string(), z.number(), z.null()]),
  method: clipped(80),
  params: z
    .object({
      name: clipped(80).optional(),
      clientInfo: z
        .object({
          name: clipped(80).optional(),
          version: clipped(40).optional(),
        })
        .optional(),
    })
    .optional(),
});

const BodySchema = z.union([z.array(z.unknown()), z.unknown()]);

function clip(value: string | null, max: number): string | null {
  return value ? value.slice(0, max) : null;
}

const VIA_PATTERN = /^[a-z0-9][a-z0-9-]{0,39}$/;

/** The `?via=` listing slug on a request URL, or null when absent or malformed. */
export function mcpUsageVia(url: string): string | null {
  try {
    const via = new URL(url).searchParams.get("via")?.trim().toLowerCase();
    return via && VIA_PATTERN.test(via) ? via : null;
  } catch {
    return null;
  }
}

/** A short keyed hash: stable for one caller, never reversible to an address. */
export function hashMcpCaller(identifier: string, salt: string): string {
  return createHmac("sha256", salt)
    .update(`mcp-caller:${identifier}`)
    .digest("hex")
    .slice(0, 12);
}

/** Requests in a raw JSON-RPC body; unparseable bodies describe nothing. */
export function describeMcpMessages(
  raw: string,
  context: McpUsageContext,
): McpUsageEvent[] {
  let parsed;
  try {
    parsed = BodySchema.parse(JSON.parse(raw));
  } catch {
    return [];
  }
  const messages = Array.isArray(parsed) ? parsed : [parsed];
  return messages.flatMap((message) => {
    const request = RequestMessageSchema.safeParse(message);
    if (!request.success) {
      return [];
    }
    const { method, params } = request.data;
    return [
      {
        ...context,
        method,
        tool: method === "tools/call" ? (params?.name ?? null) : null,
        client: params?.clientInfo?.name ?? null,
        clientVersion: params?.clientInfo?.version ?? null,
      },
    ];
  });
}

/** Never throws; usage logging must not break a request. */
export async function logMcpUsage(
  request: Request,
  endpoint: string,
): Promise<void> {
  try {
    const events = describeMcpMessages(await request.clone().text(), {
      endpoint,
      userAgent: clip(request.headers.get("user-agent"), 120),
      caller: hashMcpCaller(ipIdentifier(request), mcpUsageSalt()),
      firstParty: clip(request.headers.get(FIRST_PARTY_CLIENT_HEADER), 40),
      via: mcpUsageVia(request.url),
    });
    for (const event of events) {
      // Production usage record read back by `pnpm mcp:usage`; logger.info is dev-only.
      // eslint-disable-next-line no-console
      console.info(MCP_USAGE_LOG_PREFIX, JSON.stringify(event));
    }
  } catch {
    // A body that cannot be read is rejected by the transport; nothing to record.
  }
}

/** Feed and calendar reads share the usage log, as method `feed/read`. */
export const FEED_READ_METHOD = "feed/read";

/**
 * One usage line per read of a public feed or calendar, so agents and feed
 * apps that follow Buffalo Projects are counted beside MCP callers. App
 * Hosting hides user agents, so `?via=` on the feed URL (the place the link
 * was handed out, such as chatgpt or claude) is what says who sent the reader.
 * Never throws.
 */
export function logFeedRead(request: Request, endpoint: string): void {
  try {
    const event: McpUsageEvent = {
      endpoint,
      method: FEED_READ_METHOD,
      tool: null,
      client: null,
      clientVersion: null,
      userAgent: clip(request.headers.get("user-agent"), 120),
      caller: hashMcpCaller(ipIdentifier(request), mcpUsageSalt()),
      firstParty: clip(request.headers.get(FIRST_PARTY_CLIENT_HEADER), 40),
      via: mcpUsageVia(request.url),
    };
    // Production usage record read back by `pnpm mcp:usage`; logger.info is dev-only.
    // eslint-disable-next-line no-console
    console.info(MCP_USAGE_LOG_PREFIX, JSON.stringify(event));
  } catch {
    // Counting a read must never fail it.
  }
}
