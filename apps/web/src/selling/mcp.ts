import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { findPlacesToSell } from "./capability";
import type { SellingPlace } from "./contracts";
import {
  searchSellingPlaces,
  sellingSearchOutputSchema,
  sellingSearchSchema,
} from "./search";

import { todayIso } from "@/time/buffaloDate";

export const FIND_PLACES_TO_SELL_TOOL = findPlacesToSell.name;

/** Register the read-only places-to-sell tool on any Buffalo Projects MCP server. */
export function registerSellingMcpTools(
  server: McpServer,
  options: { today?: () => string; places?: readonly SellingPlace[] } = {},
): void {
  server.registerTool(
    FIND_PLACES_TO_SELL_TOOL,
    {
      title: findPlacesToSell.title,
      description: findPlacesToSell.about,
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
