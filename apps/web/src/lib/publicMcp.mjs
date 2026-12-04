const { fetch, AbortSignal } = globalThis;

export const PUBLIC_MCP = "https://buffaloprojects.com/mcp";

/**
 * Our own tools (the Slack bot, scripts) name themselves in this header so
 * `pnpm mcp:usage` can count them apart from everyone else's agents. It only
 * labels usage logs; it grants nothing.
 */
export const FIRST_PARTY_CLIENT_HEADER = "x-buffalo-client";

async function rpc(
  method,
  params,
  { fetcher = fetch, timeout = 15000, client = "buffalo-projects" } = {},
) {
  const response = await fetcher(PUBLIC_MCP, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      [FIRST_PARTY_CLIENT_HEADER]: client,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new Error("Buffalo Projects unavailable");
  const raw = await response.text();
  const body = /^(data|event):/.test(raw)
    ? raw
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim())
        .join("\n")
    : raw;
  const envelope = JSON.parse(body);
  if (envelope.error || envelope.result?.isError)
    throw new Error("Buffalo Projects request failed");
  return envelope.result;
}

/** Calls one public read-only tool and returns its structured content. */
export async function callPublicTool(name, args, options) {
  const result = await rpc("tools/call", { name, arguments: args }, options);
  if (!(result?.structuredContent instanceof Object))
    throw new Error("Buffalo Projects response changed");
  return result.structuredContent;
}

/** The argument names one public tool currently accepts. */
export async function publicToolInputs(name, options) {
  const result = await rpc("tools/list", {}, options);
  if (!Array.isArray(result?.tools))
    throw new Error("Buffalo Projects response changed");
  const tool = result.tools.find((entry) => entry.name === name);
  return Object.keys(tool?.inputSchema?.properties ?? {});
}

/** Names of the tools the public server currently lists. */
export async function listPublicTools(options) {
  const result = await rpc("tools/list", {}, options);
  if (!Array.isArray(result?.tools))
    throw new Error("Buffalo Projects response changed");
  return result.tools.map((tool) => tool.name);
}
