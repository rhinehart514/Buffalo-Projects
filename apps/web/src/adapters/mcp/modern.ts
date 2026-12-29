import {
  type Implementation,
  LATEST_PROTOCOL_VERSION,
  SUPPORTED_PROTOCOL_VERSIONS,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

import {
  answerEvents,
  EVENTS_EXTENSION,
  NAMED_EVENT_METHODS,
  type EventHost,
} from "./events";
import {
  type Message,
  messageSchema,
  type ModernAnswer,
  type RpcId,
} from "./modernMessage";

/*
 * MCP 2026-07-28, for anybody. That revision has no handshake: every
 * request names its version and the caller. The installed SDK stops at
 * 2025-11-25, so this checks what the new revision asks for, hands the request
 * to the same SDK server as an older one, and adds what the new answer needs.
 * Anything that doesn't speak 2026-07-28 goes to the SDK untouched.
 */

export const MODERN_PROTOCOL_VERSION = "2026-07-28";

const META = "io.modelcontextprotocol/";
const VERSION_KEY = `${META}protocolVersion`;
const CAPABILITIES_KEY = `${META}clientCapabilities`;
const SERVER_INFO_KEY = `${META}serverInfo`;
const REQUEST_META = [
  VERSION_KEY,
  CAPABILITIES_KEY,
  `${META}clientInfo`,
  `${META}logLevel`,
];

const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;
const HEADER_MISMATCH = -32020;
const UNSUPPORTED_VERSION = -32022;
/** What the SDK answers for a missing resource; the new revision says invalid params. */
const LEGACY_RESOURCE_NOT_FOUND = -32002;

/** How long a client may keep a list before asking again. */
const LIST_TTL_MS = 5 * 60 * 1000;

/** A method the SDK answers. */
interface SdkMethod {
  readonly method: string;
  /** The parameter `Mcp-Name` repeats, when there is one. */
  readonly named?: string;
  readonly cached?: boolean;
}

const SDK_METHODS: readonly SdkMethod[] = [
  { method: "tools/list", cached: true },
  { method: "tools/call", named: "name" },
  { method: "resources/list", cached: true },
  { method: "resources/templates/list", cached: true },
  { method: "resources/read", named: "uri", cached: true },
  { method: "prompts/list", cached: true },
  { method: "prompts/get", named: "name" },
  { method: "completion/complete" },
];
const sdkMethod = (name: string) =>
  SDK_METHODS.find(({ method }) => method === name);
const CACHE = { ttlMs: LIST_TTL_MS, cacheScope: "private" } as const;

/** The answers are one person's, as the SDK path's are. */
const HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

const jsonSchema = z.json();
type Json = z.infer<typeof jsonSchema>;

const handshakeRequestSchema = z.object({ method: z.literal("initialize") });

const claimSchema = z.object({
  params: z.object({
    _meta: z.looseObject({ [VERSION_KEY]: z.string() }),
  }),
});

const sdkAnswerSchema = z.union([
  z.object({ result: z.looseObject({}) }),
  z.object({
    error: z.object({
      code: z.number(),
      message: z.string(),
      data: z.unknown().optional(),
    }),
  }),
]);

const handshakeSchema = z.object({
  result: z.object({
    capabilities: z.record(z.string(), z.looseObject({})),
    instructions: z.string().optional(),
    serverInfo: z.looseObject({}),
  }),
});

const olderHandshakeSchema = z.looseObject({
  result: z.looseObject({ capabilities: z.looseObject({}) }),
});

/** The request's JSON, or undefined when it isn't any. */
function parsedJson(body: string): Json | undefined {
  try {
    return jsonSchema.parse(JSON.parse(body));
  } catch {
    return undefined;
  }
}

/**
 * Whether a request speaks a revision with no handshake: it says 2026-07-28 in
 * its header, or names a version in its own body that the SDK doesn't know.
 */
function speaksModern(request: Request, sent: Json | undefined): boolean {
  const header = request.headers.get("mcp-protocol-version");
  if (Array.isArray(sent) || (header && isSdkVersion(header))) {
    return false;
  }
  return (
    (header === MODERN_PROTOCOL_VERSION ||
      claimSchema.safeParse(sent).success) &&
    !handshakeRequestSchema.safeParse(sent).success
  );
}

const isSdkVersion = (version: string) =>
  SUPPORTED_PROTOCOL_VERSIONS.includes(version);

/** A header as sent; the spec lets a name travel as `=?base64?...?=`. */
function headerValue(request: Request, name: string): string | null {
  const value = request.headers.get(name);
  const encoded = /^=\?base64\?(.*)\?=$/u.exec(value ?? "")?.[1];
  return encoded === undefined
    ? value
    : Buffer.from(encoded, "base64").toString("utf8");
}

function headerMismatch(
  request: Request,
  name: string,
  expected: string,
): ModernAnswer | null {
  const value = headerValue(request, name);
  return value === expected
    ? null
    : {
        status: 400,
        error: {
          code: HEADER_MISMATCH,
          message:
            value === null
              ? `Header mismatch: ${name} header is missing; the body says '${expected}'`
              : `Header mismatch: ${name} header value '${value}' does not match body value '${expected}'`,
        },
      };
}

/** Why a request breaks the revision's own rules, or null when it doesn't. */
function refusal(request: Request, message: Message): ModernAnswer | null {
  const meta = message.params._meta ?? {};
  const version = z.string().safeParse(meta[VERSION_KEY]).data;
  if (version === undefined) {
    return {
      status: 400,
      error: {
        code: INVALID_PARAMS,
        message: `Invalid params: _meta needs ${VERSION_KEY}`,
      },
    };
  }
  const versionHeader = headerMismatch(
    request,
    "MCP-Protocol-Version",
    version,
  );
  if (versionHeader) {
    return versionHeader;
  }
  if (version !== MODERN_PROTOCOL_VERSION) {
    return {
      status: 400,
      error: {
        code: UNSUPPORTED_VERSION,
        message: "Unsupported protocol version",
        data: {
          supported: [MODERN_PROTOCOL_VERSION, ...SUPPORTED_PROTOCOL_VERSIONS],
          requested: version,
        },
      },
    };
  }
  if (!z.looseObject({}).safeParse(meta[CAPABILITIES_KEY]).success) {
    return {
      status: 400,
      error: {
        code: INVALID_PARAMS,
        message: `Invalid params: _meta needs ${CAPABILITIES_KEY}`,
      },
    };
  }
  const method = headerMismatch(request, "Mcp-Method", message.method);
  if (method) {
    return method;
  }
  const named = NAMED_EVENT_METHODS.includes(message.method)
    ? "name"
    : sdkMethod(message.method)?.named;
  const name = named && z.string().safeParse(message.params[named]).data;
  return name ? headerMismatch(request, "Mcp-Name", name) : null;
}

/** Runs one request through the SDK server, as a client of its newest version. */
type RunSdk = (
  request: Request,
  body: string,
) => Promise<{ readonly response: Response; readonly raw: string }>;

async function throughSdk(
  request: Request,
  message: Message & { readonly id: RpcId },
  run: RunSdk,
): Promise<string> {
  const { _meta, ...params } = message.params;
  const meta = Object.fromEntries(
    Object.entries(_meta ?? {}).filter(([key]) => !REQUEST_META.includes(key)),
  );
  const body = JSON.stringify({
    jsonrpc: "2.0",
    id: message.id,
    method: message.method,
    params: { ...params, _meta: Object.keys(meta).length ? meta : undefined },
  });
  const headers = new Headers(request.headers);
  headers.set("Accept", "application/json, text/event-stream");
  headers.set("MCP-Protocol-Version", LATEST_PROTOCOL_VERSION);
  headers.delete("Content-Length");
  const { response } = await run(
    new Request(request.url, { method: "POST", headers, body }),
    body,
  );
  return response.text();
}

/** What `server/discover` answers: the SDK server's own handshake, plus Events. */
async function discover(
  request: Request,
  id: RpcId,
  run: RunSdk,
  wakes: boolean,
): Promise<ModernAnswer> {
  const { result } = handshakeSchema.parse(
    JSON.parse(
      await throughSdk(
        request,
        {
          jsonrpc: "2.0",
          id,
          method: "initialize",
          params: {
            protocolVersion: LATEST_PROTOCOL_VERSION,
            capabilities: {},
            clientInfo: { name: "server-discover", version: "1" },
          },
        },
        run,
      ),
    ),
  );
  return {
    result: {
      supportedVersions: [
        MODERN_PROTOCOL_VERSION,
        ...SUPPORTED_PROTOCOL_VERSIONS,
      ],
      capabilities: {
        // There is no stream to tell a client that a list changed.
        ...Object.fromEntries(
          Object.entries(result.capabilities).map(
            ([name, { listChanged: _, subscribe: __, ...rest }]) => [
              name,
              rest,
            ],
          ),
        ),
        // ChatGPT looks for the first, the extension's own text for the second.
        ...(wakes
          ? { events: {}, extensions: { [EVENTS_EXTENSION]: {} } }
          : null),
      },
      instructions: result.instructions,
      ...CACHE,
    },
  };
}

async function sdkAnswer(
  request: Request,
  message: Message & { readonly id: RpcId },
  run: RunSdk,
): Promise<ModernAnswer> {
  const answer = sdkAnswerSchema.parse(
    JSON.parse(await throughSdk(request, message, run)),
  );
  if ("result" in answer) {
    return sdkMethod(message.method)?.cached
      ? { result: { ...answer.result, ...CACHE } }
      : answer;
  }
  return answer.error.code === LEGACY_RESOURCE_NOT_FOUND
    ? { error: { ...answer.error, code: INVALID_PARAMS } }
    : answer;
}

export interface ModernDependencies {
  readonly run: RunSdk;
  readonly serverInfo: Implementation;
  /** Null while nothing here can wake this caller. */
  readonly events: EventHost | null;
}

/**
 * The answer to a 2026-07-28 request, or null when the request speaks an
 * older version and the SDK should have it as it came.
 */
export async function answerModern(
  request: Request,
  body: string,
  { run, serverInfo, events }: ModernDependencies,
): Promise<Response | null> {
  const sent = parsedJson(body);
  if (!speaksModern(request, sent)) {
    return null;
  }
  const parsed = messageSchema.safeParse(sent);
  if (!parsed.success) {
    return respond(null, {
      status: 400,
      error: {
        code: INVALID_REQUEST,
        message: "Send one JSON-RPC request or notification",
      },
    });
  }
  const message = parsed.data;
  const { id, method } = message;
  const refused = refusal(request, message);
  if (refused) {
    return respond(id ?? null, refused);
  }
  if (id === undefined) {
    return new Response(null, { status: 202, headers: HEADERS });
  }
  const answer =
    method === "server/discover"
      ? await discover(request, id, run, events !== null)
      : sdkMethod(method)
        ? await sdkAnswer(request, { ...message, id }, run)
        : ((events && (await answerEvents(method, message.params, events))) ?? {
            status: 404,
            error: { code: METHOD_NOT_FOUND, message: "Method not found" },
          });
  return respond(id, answer, serverInfo);
}

function respond(
  id: RpcId | null,
  answer: ModernAnswer,
  serverInfo?: Implementation,
): Response {
  if ("error" in answer) {
    const { error, status } = answer;
    return Response.json(
      { jsonrpc: "2.0", id, error },
      {
        status: status ?? (error.code === METHOD_NOT_FOUND ? 404 : 200),
        headers: HEADERS,
      },
    );
  }
  const { _meta, ...result } = answer.result;
  return Response.json(
    {
      jsonrpc: "2.0",
      id,
      result: {
        resultType: "complete",
        ...result,
        _meta: {
          ...z.looseObject({}).optional().catch(undefined).parse(_meta),
          [SERVER_INFO_KEY]: serverInfo,
        },
      },
    },
    { headers: HEADERS },
  );
}

const olderEventSchema = messageSchema.extend({
  id: z.union([z.string(), z.number()]),
  method: z.enum(["events/list", "events/subscribe", "events/unsubscribe"]),
});

/**
 * The same events for an app that still opens with `initialize`, which the
 * installed SDK knows nothing of: its handshake says they are here, and its
 * `events/*` requests are answered. Null leaves the request to the SDK.
 */
export async function answerOlderEvents(
  request: Request,
  body: string,
  { run, events }: { readonly run: RunSdk; readonly events: EventHost },
): Promise<{ readonly response: Response; readonly raw: string } | null> {
  const sent = parsedJson(body);
  if (handshakeRequestSchema.safeParse(sent).success) {
    const { response, raw } = await run(request, body);
    const answer = olderHandshakeSchema.safeParse(parsedJson(raw)).data;
    if (!answer) {
      return { response: new Response(raw, response), raw };
    }
    const { result } = answer;
    const told = JSON.stringify({
      ...answer,
      result: {
        ...result,
        capabilities: { ...result.capabilities, events: {} },
      },
    });
    const headers = new Headers(response.headers);
    headers.delete("Content-Length");
    return {
      response: new Response(told, { status: response.status, headers }),
      raw: told,
    };
  }
  const message = olderEventSchema.safeParse(sent);
  if (!message.success) {
    return null;
  }
  const { id, method, params } = message.data;
  const answer = await answerEvents(method, params, events);
  if (!answer) {
    return null;
  }
  const raw = JSON.stringify({
    jsonrpc: "2.0",
    id,
    ...("error" in answer
      ? { error: answer.error }
      : { result: answer.result }),
  });
  return {
    response: new Response(raw, {
      headers: { ...HEADERS, "Content-Type": "application/json" },
    }),
    raw,
  };
}
