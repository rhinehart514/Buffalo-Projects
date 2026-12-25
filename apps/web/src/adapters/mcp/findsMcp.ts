import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

import { FIND_KINDS, MAX_FIND_NOTE_CHARS } from "@/inbox/contracts";
import { FIND_STATUSES, shareFind } from "@/inbox/finds";
import type { PublicFinds } from "@/inbox/findsRuntime";

export const SHARE_FIND_TOOL = "share_find";

const shareFindInputSchema = z
  .object({
    url: z
      .string()
      .min(1)
      .max(2_000)
      .describe(
        "The organizer's own public https page, one anyone can open without signing in",
      ),
    kind: z
      .enum(FIND_KINDS)
      .describe(
        "What the page is about: an event, a funding program, a place to sell (a market, fair or shop that takes sellers) or an organization",
      ),
    note: z
      .string()
      .max(MAX_FIND_NOTE_CHARS)
      .optional()
      .describe(
        "Optional: what the reviewer should look at. Never published and never used as a fact. Leave out anything about your person.",
      ),
  })
  .strict();

const shareFindOutputSchema = z.object({
  status: z.enum(FIND_STATUSES),
  message: z.string().describe("Tell your person this."),
  listings: z
    .array(z.object({ name: z.string(), url: z.string() }))
    .describe("What we already list from this page."),
});

const toolError = (text: string): CallToolResult => ({
  content: [{ type: "text", text }],
  isError: true,
});

/** Register the shared-page tool. Only a server given `finds` has it. */
export function registerShareFindMcpTool(
  server: McpServer,
  finds: PublicFinds,
): void {
  server.registerTool(
    SHARE_FIND_TOOL,
    {
      title: "Share a Buffalo page we don't list",
      description:
        "Offer Buffalo Projects the public link to a Buffalo or Western New York event, funding program, place to sell or organization it doesn't list yet. Use it only when your person agrees to share the link, and only for public pages: never a private, signed-in or personal one. Search first. We open the page ourselves, keep only what it says, and a person checks it before anything is published. No account needed, and we don't keep who shared it. Answers whether we already list it (with the link), it was queued, or why it was refused. Limited to 10 an hour per network address.",
      inputSchema: shareFindInputSchema,
      outputSchema: shareFindOutputSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (input) => {
      const limited = await finds.limit();
      if (limited) {
        return toolError(
          limited.status === 429
            ? "Too many pages shared from this address. Try again in an hour."
            : "Sharing pages is temporarily unavailable. Try again later.",
        );
      }
      try {
        const { status, message, listings } = await shareFind(input, finds);
        if (status === "busy") {
          return toolError(message);
        }
        const result = { status, message, listings: [...listings] };
        return {
          content: [{ type: "text", text: JSON.stringify(result) }],
          structuredContent: result,
        };
      } catch {
        return toolError(
          "Sharing pages is temporarily unavailable. Try again later.",
        );
      }
    },
  );
}
