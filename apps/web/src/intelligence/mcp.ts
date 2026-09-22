import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import {
  contextInputSchema,
  contextOutputSchema,
  type inspectContext,
} from "./context";
import {
  discoverInputSchema,
  discoveryOutputSchema,
  type DiscoveryInput,
  type DiscoveryOutput,
} from "./contracts";
import { createIntelligenceRuntime } from "./runtime";

export interface IntelligenceMcpOptions {
  readonly enabled: boolean;
  readonly inspect?: (input: {
    id: string;
    limit: number;
  }) => ReturnType<typeof inspectContext>;
  readonly discover?: (input: DiscoveryInput) => Promise<DiscoveryOutput>;
}
/** Same domain query as web/API; no private workspace tools on the public server. */
export function registerIntelligenceTools(
  server: McpServer,
  options: IntelligenceMcpOptions,
): void {
  if (!options.enabled) {
    return;
  }
  server.registerTool(
    "inspect_buffalo_context",
    {
      title: "Inspect source-backed Buffalo connections",
      description:
        "Recheck a discovery record and find public records sharing published organization or place references. Derived connections do not establish partnerships, availability or personal relationships. Private people, contact details and intentions are not included.",
      inputSchema: contextInputSchema,
      outputSchema: contextOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (input) => {
      try {
        const result = contextOutputSchema.parse(
          await (
            options.inspect ??
            ((value) => createIntelligenceRuntime().inspect(value))
          )(input),
        );
        return {
          structuredContent: result,
          content: [{ type: "text", text: JSON.stringify(result) }],
        };
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: "Source context is unavailable. Earlier content is not reconstructed.",
            },
          ],
        };
      }
    },
  );
  const run =
    options.discover ??
    ((input) => createIntelligenceRuntime().discover(input));
  server.registerTool(
    "discover_buffalo",
    {
      title: "Find source-backed ways to make progress in Buffalo",
      description:
        "Search current published jobs, events, project asks, exhibits, outputs and spaces against an explicit intent. Returns evidence, observation times, coverage gaps and bounded ranking, not a complete inventory or a promise of fit. Location/date filters require source evidence. Accountless, read-only and local computation only: this never saves an intent, spends a model budget, books space, sends a response or publishes private information.",
      inputSchema: discoverInputSchema,
      outputSchema: discoveryOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (input) => {
      try {
        const result = discoveryOutputSchema.parse(await run(input));
        return {
          structuredContent: result,
          content: [{ type: "text", text: JSON.stringify(result) }],
        };
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: "Discovery is temporarily unavailable. No request was saved.",
            },
          ],
        };
      }
    },
  );
}
