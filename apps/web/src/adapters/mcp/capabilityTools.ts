import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { Capability } from "@/kernel/contract";
import type { Kernel } from "@/kernel/kernel";

/** Any capability as an MCP tool, from what it already says about itself. */
export function registerCapabilityTool(
  server: McpServer,
  kernel: Kernel,
  capability: Capability,
): void {
  server.registerTool(
    capability.name,
    {
      title: capability.title,
      description: capability.about,
      inputSchema: capability.input,
      outputSchema: capability.output,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (input) => {
      const { output } = await kernel.callByName(capability.name, input);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(output) }],
        structuredContent: output,
      };
    },
  );
}
