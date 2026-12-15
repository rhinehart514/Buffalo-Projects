import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { PUBLIC_SITE_URL } from "@/lib/publicPages";

/**
 * One address for everyone. Without a key, calling `sign_in` on /mcp answers
 * HTTP 401 with this server's sign-in (the route does that before the server
 * runs), and MCP clients open the browser and retry with the key the person
 * approved. With a key, the same call says what that key now reaches.
 */
export const SIGN_IN_TOOL = "sign_in";

const signInCallSchema = z.object({
  id: z.union([z.string(), z.number()]).nullish(),
  method: z.literal("tools/call"),
  params: z.object({ name: z.literal(SIGN_IN_TOOL) }),
});

/** A single sign_in call's JSON-RPC id (null if it sent none), or false for anything else. */
export function asksToSignIn(body: string): string | number | null | false {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return false;
  }
  const call = signInCallSchema.safeParse(parsed);
  return call.success ? (call.data.id ?? null) : false;
}

export function registerSignInTool(server: McpServer, signedIn: boolean): void {
  server.registerTool(
    SIGN_IN_TOOL,
    {
      title: "Sign in to your own projects and account",
      description:
        "Sign the person in to their own Buffalo Projects account: their projects, teams, handoffs, saved searches and applications, what most people connect this server for. Call it when they ask about their own work. Their app opens the browser once to sign in, and this same server then also lists the buffalo.* tools for them. Public questions (jobs, events, funding, organizations, address checks) never need it.",
      inputSchema: {},
      outputSchema: { signedIn: z.boolean() },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    () => {
      const text = signedIn
        ? "Signed in. This server now also lists the buffalo.* tools for your person's own projects; call buffalo.project with no projectId first. If your app still shows only the public tools, reconnect this server to refresh its tool list."
        : `Not signed in. Connect ${PUBLIC_SITE_URL}/mcp as a remote MCP server in an app that signs in (Claude, ChatGPT, Cursor, VS Code, Claude Code) and call sign_in again, or send Authorization: Bearer with a key from ${PUBLIC_SITE_URL}/agents.`;
      return {
        structuredContent: { signedIn },
        content: [{ type: "text" as const, text }],
      };
    },
  );
}
