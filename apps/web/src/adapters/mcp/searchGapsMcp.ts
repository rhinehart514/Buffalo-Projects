import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { LOOKED_FOR_KINDS } from "@/demand/lookedFor";
import { SearchGapsSchema, type SearchGapsOptions } from "@/demand/publicGaps";

export const SEARCH_GAPS_TOOL = "list_search_gaps";

/** What was searched for here and not found. Registered only while SEARCH_GAPS_OPEN=1. */
export function registerSearchGapsMcpTool(
  server: McpServer,
  { read }: SearchGapsOptions,
): void {
  server.registerTool(
    SEARCH_GAPS_TOOL,
    {
      title: "What Buffalo searched for and couldn't find here",
      description:
        "List the topics searched for on Buffalo Projects over the last four weeks that found nothing or only one or two results: kinds of jobs and skills, event topics, funding and organization fields. Use when someone wants to know what to offer, list or start in Buffalo. It counts searches, never people, from a fixed list of topics, and leaves out anything searched on only a few days. An empty list means nothing has passed that floor yet.",
      inputSchema: z
        .object({
          kind: z
            .enum(LOOKED_FOR_KINDS)
            .optional()
            .describe("Only this kind; any is searches across kinds"),
        })
        .strict(),
      outputSchema: SearchGapsSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ kind }) => {
      const all = await read();
      const structured = kind
        ? { ...all, gaps: all.gaps.filter((gap) => gap.kind === kind) }
        : all;
      return {
        content: [{ type: "text" as const, text: JSON.stringify(structured) }],
        structuredContent: structured,
      };
    },
  );
}
