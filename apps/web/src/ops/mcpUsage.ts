import { createHmac } from "node:crypto";

import { z } from "zod";

// Shared with scripts/mcp-usage.mjs, which reads the lines back.
import LOG from "./mcpUsageLog.json";

import { createConfiguredProcessSalt } from "@/lib/configuredProcessSalt";
import { ipIdentifier } from "@/services/http/rateLimit";

const mcpUsageSalt = createConfiguredProcessSalt("JOB_REPORT_IP_SALT");

/** Our own tools name themselves in this header. It labels logs, grants nothing. */
export const FIRST_PARTY_CLIENT_HEADER = "x-buffalo-client";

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
 *
 * A signed-in call also carries `account`: a keyed hash of the person the key
 * belongs to, which counts one person across networks and never names them. It
 * is null on a public call made without a key. A tool call carries what it came to: `ok`, `results`
 * (how many records it returned, when the tool returns a list) and `ms` for
 * the whole request. A call turned away before it reached a tool is one line
 * with method `refused` and why (`logMcpRefusal`); when a caller without a key
 * reached for a person's own tool, it names that tool.
 */
export const MCP_USAGE_LOG_PREFIX = LOG.prefix;

interface McpUsageEvent {
  endpoint: string;
  method: string;
  tool: string | null;
  client: string | null;
  clientVersion: string | null;
  userAgent: string | null;
  caller: string;
  firstParty: string | null;
  via: string | null;
  /** Keyed hash of the signed-in person; absent on a refused call or a feed read. */
  account?: string | null | undefined;
  /** Tool calls only: whether the tool answered without an error. */
  ok?: boolean | undefined;
  /** Tool calls only: records returned, or null when the tool returns no list. */
  results?: number | null | undefined;
  /** Milliseconds the whole request took. */
  ms?: number | undefined;
  /** Method `refused` only. */
  reason?: McpRefusal;
}

type McpUsageContext = Pick<
  McpUsageEvent,
  "endpoint" | "userAgent" | "caller" | "firstParty" | "via" | "account" | "ms"
>;

/** Why a call never reached a tool. */
type McpRefusal = "no-key" | "bad-key" | "rate-limit";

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

/** The same hash, for the person a key belongs to: one account across networks. */
function hashMcpAccount(principalId: string, salt: string): string {
  return createHmac("sha256", salt)
    .update(`mcp-account:${principalId}`)
    .digest("hex")
    .slice(0, 12);
}

function messagesIn(raw: string): unknown[] {
  try {
    const parsed = BodySchema.parse(JSON.parse(raw));
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [];
  }
}

/** A tool's own arguments, whatever they are. */
const ToolArgumentsSchema = z.looseObject({});
const ToolCallSchema = z.object({
  id: z.union([z.string(), z.number()]),
  method: z.literal("tools/call"),
  params: z.object({
    name: clipped(80),
    arguments: ToolArgumentsSchema.optional().catch(undefined),
  }),
});
/** A tool's structured answer: any shape, read only for how much it holds. */
const StructuredAnswerSchema = z.looseObject({
  total: z.number().int().min(0).optional(),
  pagination: z
    .looseObject({ totalMatching: z.number().int().min(0).optional() })
    .optional(),
});
const ToolAnswerSchema = z.object({
  id: z.union([z.string(), z.number()]),
  error: z.unknown().optional(),
  result: z
    .object({
      isError: z.boolean().optional(),
      structuredContent: StructuredAnswerSchema.optional().catch(undefined),
    })
    .optional(),
});

/** One tool call matched to its answer. `args` and `structured` are read for a count, never logged. */
export interface AnsweredToolCall {
  id: string | number;
  tool: string;
  args: z.infer<typeof ToolArgumentsSchema>;
  ok: boolean;
  structured: z.infer<typeof StructuredAnswerSchema> | undefined;
}

/** The tool calls in a request body, each with what the server answered. */
export function answeredToolCalls(
  body: string,
  answer: string,
): AnsweredToolCall[] {
  const answers = new Map<string | number, z.infer<typeof ToolAnswerSchema>>();
  for (const message of messagesIn(answer)) {
    const parsed = ToolAnswerSchema.safeParse(message);
    if (parsed.success) {
      answers.set(parsed.data.id, parsed.data);
    }
  }
  return messagesIn(body).flatMap((message) => {
    const call = ToolCallSchema.safeParse(message);
    if (!call.success) {
      return [];
    }
    const reply = answers.get(call.data.id);
    return [
      {
        id: call.data.id,
        tool: call.data.params.name,
        args: call.data.params.arguments ?? {},
        ok: Boolean(
          reply && reply.error === undefined && !reply.result?.isError,
        ),
        structured: reply?.result?.structuredContent,
      },
    ];
  });
}

/**
 * How many records an answered call returned: its stated total when it gives
 * one (`pagination.totalMatching`, `total`), else the length of its first
 * list. Null for a failed call or an answer with no list, such as one job or
 * a report.
 */
export function countResults({
  ok,
  structured,
}: Pick<AnsweredToolCall, "ok" | "structured">): number | null {
  if (!ok || !structured) {
    return null;
  }
  const stated = structured.pagination?.totalMatching ?? structured.total;
  if (stated !== undefined) {
    return stated;
  }
  const list = Object.values(structured).find((value) => Array.isArray(value));
  return Array.isArray(list) ? list.length : null;
}

/**
 * Requests in a raw JSON-RPC body; unparseable bodies describe nothing. With
 * the server's `answer`, each tool call also says what it came to.
 */
export function describeMcpMessages(
  raw: string,
  context: McpUsageContext,
  answer: string | null = null,
): McpUsageEvent[] {
  const outcomes = new Map(
    answer === null
      ? []
      : answeredToolCalls(raw, answer).map((call) => [call.id, call]),
  );
  return messagesIn(raw).flatMap((message) => {
    const request = RequestMessageSchema.safeParse(message);
    if (!request.success) {
      return [];
    }
    const { id, method, params } = request.data;
    const outcome = id === null ? undefined : outcomes.get(id);
    return [
      {
        ...context,
        method,
        tool: method === "tools/call" ? (params?.name ?? null) : null,
        client: params?.clientInfo?.name ?? null,
        clientVersion: params?.clientInfo?.version ?? null,
        // Absent (and so unwritten) on anything but an answered tool call.
        ok: outcome?.ok,
        results: outcome && countResults(outcome),
      },
    ];
  });
}

function requestContext(request: Request, endpoint: string) {
  return {
    endpoint,
    userAgent: clip(request.headers.get("user-agent"), 120),
    caller: hashMcpCaller(ipIdentifier(request), mcpUsageSalt()),
    firstParty: clip(request.headers.get(FIRST_PARTY_CLIENT_HEADER), 40),
    via: mcpUsageVia(request.url),
  };
}

/** An account step has no request behind it: only the account and the door. */
interface AccountStepEvent {
  method: (typeof ACCOUNT_STEP_METHODS)[AccountStep];
  account: string;
  how: "app" | "page" | null;
}

function writeUsage(event: McpUsageEvent | AccountStepEvent): void {
  // Production usage record read back by `pnpm mcp:usage`; logger.info is dev-only.
  // eslint-disable-next-line no-console
  console.info(MCP_USAGE_LOG_PREFIX, JSON.stringify(event));
}

/** What a request came to, known once the server has answered. */
interface McpUsageOutcome {
  /** The person the key belongs to, logged only as a keyed hash; null without a key. */
  principalId: string | null;
  /** The request's JSON body, read before the transport consumed it. */
  body: string;
  /** The server's JSON answer, or null when it failed before answering. */
  answer: string | null;
  ms: number;
}

/** Never throws; usage logging must not break a request. */
export async function logMcpUsage(
  request: Request,
  endpoint: string,
  outcome: McpUsageOutcome | null = null,
): Promise<void> {
  try {
    const events = describeMcpMessages(
      outcome?.body ?? (await request.clone().text()),
      {
        ...requestContext(request, endpoint),
        account: outcome?.principalId
          ? hashMcpAccount(outcome.principalId, mcpUsageSalt())
          : null,
        ms: outcome?.ms,
      },
      outcome?.answer ?? null,
    );
    events.forEach(writeUsage);
  } catch {
    // A body that cannot be read is rejected by the transport; nothing to record.
  }
}

const MCP_REFUSED_METHOD = LOG.methods.refused;

/**
 * One line for a call turned away before it reached a tool: no key, a key
 * that no longer works, or over a rate limit. The line says who (by network)
 * and why, and which tool when that is what needed a key, never the arguments.
 * Never throws.
 */
export function logMcpRefusal(
  request: Request,
  endpoint: string,
  reason: McpRefusal,
  tool: string | null = null,
): void {
  try {
    const event: McpUsageEvent = {
      ...requestContext(request, endpoint),
      method: MCP_REFUSED_METHOD,
      tool,
      client: null,
      clientVersion: null,
      reason,
    };
    writeUsage(event);
  } catch {
    // Counting a refusal must never change it.
  }
}

/** Steps an account takes on its way to using an agent, in the usage log. */
const ACCOUNT_STEP_METHODS = {
  created: LOG.methods.accountCreated,
  keyCreated: LOG.methods.keyCreated,
} as const;
type AccountStep = keyof typeof ACCOUNT_STEP_METHODS;

/**
 * One line when an account is made or gets an agent key, carrying the same
 * `account` hash as its later calls, so `pnpm mcp:usage` can follow accounts
 * from sign-up to a key to a first read to coming back. `how` says where a
 * key came from: `app` (an agent app signed in) or `page` (made on the
 * Agents page). Never throws.
 */
export function logAccountStep(
  step: AccountStep,
  principalId: string,
  how: "app" | "page" | null = null,
): void {
  try {
    writeUsage({
      method: ACCOUNT_STEP_METHODS[step],
      account: hashMcpAccount(principalId, mcpUsageSalt()),
      how,
    });
  } catch {
    // Counting a step must never fail it.
  }
}

/** Feed and calendar reads share the usage log, as method `feed/read`. */
export const FEED_READ_METHOD = LOG.methods.feedRead;

/**
 * One usage line per read of a public feed, calendar or JSON API (jobs,
 * events, job sources, an organization), so agents and feed apps that follow
 * Buffalo Projects are counted beside MCP callers. The CDN answers a cached
 * read itself, so this counts reads that reached the server: a floor. App
 * Hosting hides user agents, so `?via=` on the feed URL (the place the link
 * was handed out, such as chatgpt or claude) is what says who sent the reader.
 * Never throws.
 */
export function logFeedRead(request: Request, endpoint: string): void {
  try {
    const event: McpUsageEvent = {
      ...requestContext(request, endpoint),
      method: FEED_READ_METHOD,
      tool: null,
      client: null,
      clientVersion: null,
    };
    writeUsage(event);
  } catch {
    // Counting a read must never fail it.
  }
}
