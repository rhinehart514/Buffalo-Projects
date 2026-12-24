import { z } from "zod";

import { OAUTH_SCOPES } from "@/projectRecord/oauth";

/**
 * What a caller without a key may do on `/mcp` (Jacob, 12/24): connect, list
 * the tools and call the public ones. A call to a person's own `buffalo.*`
 * tool is answered 401, which is the app's cue to open sign-in and try again.
 */

/** Every tool that reads or writes one person's own work starts with this. */
const OWN_TOOL_PREFIX = "buffalo.";

const messageSchema = z.object({
  id: z.union([z.string(), z.number()]).nullish().catch(null),
  method: z.string(),
  params: z
    .looseObject({ name: z.string().optional().catch(undefined) })
    .optional()
    .catch(undefined),
});

const bodySchema = z.union([z.array(z.unknown()), z.unknown()]);

export interface OpenRequest {
  /** The first call to a person's own tool, or null when there is none. */
  readonly ownCall: {
    readonly tool: string;
    readonly id: string | number | null;
  } | null;
  readonly toolCalls: number;
  /** Whether answering reads the published events: connecting and listing don't. */
  readonly readsRecords: boolean;
}

function messagesIn(body: string): z.infer<typeof messageSchema>[] {
  try {
    const sent = bodySchema.parse(JSON.parse(body));
    return (Array.isArray(sent) ? sent : [sent]).flatMap((message) => {
      const parsed = messageSchema.safeParse(message);
      return parsed.success ? [parsed.data] : [];
    });
  } catch {
    return [];
  }
}

/** What a JSON-RPC body asks for. A body that doesn't parse asks for nothing; the transport refuses it. */
export function readOpenRequest(body: string): OpenRequest {
  const messages = messagesIn(body);
  const calls = messages.filter(({ method }) => method === "tools/call");
  const own = calls.find(({ params }) =>
    params?.name?.startsWith(OWN_TOOL_PREFIX),
  );
  return {
    ownCall: own
      ? { tool: own.params?.name ?? OWN_TOOL_PREFIX, id: own.id ?? null }
      : null,
    toolCalls: calls.length,
    readsRecords: messages.some(
      ({ method }) => method === "tools/call" || method === "resources/read",
    ),
  };
}

const listSchema = z.looseObject({
  result: z.looseObject({
    tools: z.array(
      z.looseObject({
        name: z.string(),
        _meta: z.looseObject({}).optional(),
      }),
    ),
  }),
});

/**
 * Says on each listed tool whether it needs sign-in, the way ChatGPT reads it
 * (`_meta.securitySchemes`, developers.openai.com/apps-sdk/build/auth, read
 * 12/24). Claude needs no label: it goes by the 401.
 */
export function withSecuritySchemes(body: string): string {
  let parsed;
  try {
    parsed = listSchema.safeParse(JSON.parse(body));
  } catch {
    return body;
  }
  if (!parsed.success) {
    return body;
  }
  const oauth = { type: "oauth2", scopes: OAUTH_SCOPES };
  const { result } = parsed.data;
  const tools = result.tools.map((tool) => ({
    ...tool,
    _meta: {
      ...tool._meta,
      securitySchemes: tool.name.startsWith(OWN_TOOL_PREFIX)
        ? [oauth]
        : [{ type: "noauth" }, oauth],
    },
  }));
  return JSON.stringify({ ...parsed.data, result: { ...result, tools } });
}
