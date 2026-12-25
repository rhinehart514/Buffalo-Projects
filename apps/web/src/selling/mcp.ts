import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { SellingPlace } from "./contracts";
import {
  searchSellingPlaces,
  sellingSearchOutputSchema,
  sellingSearchSchema,
} from "./search";

import { todayIso } from "@/time/buffaloDate";

export const FIND_PLACES_TO_SELL_TOOL = "find_places_to_sell";

/** Register the read-only places-to-sell tool on any Buffalo Projects MCP server. */
export function registerSellingMcpTools(
  server: McpServer,
  options: { today?: () => string; places?: readonly SellingPlace[] } = {},
): void {
  server.registerTool(
    FIND_PLACES_TO_SELL_TOOL,
    {
      title: "Find where makers can sell in Buffalo and WNY",
      description:
        "Find markets, shops, shared kitchens and studios around Buffalo and Western New York for someone who makes food, crafts, art or farm goods: whether each is taking new makers, how to apply, by when and what it costs, quoted from its own page with the day we checked. When its page doesn't say, the status is doesnt-say and askThem has its published phone or address.",
      inputSchema: sellingSearchSchema,
      outputSchema: sellingSearchOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (input) => {
      const result = await searchSellingPlaces(input, {
        today: options.today?.() ?? todayIso(),
        places: options.places,
      });
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result) }],
        structuredContent: result,
      };
    },
  );
}
