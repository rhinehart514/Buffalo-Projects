import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { WaitsForYes, waitsSchema } from "@/kernel/asks";
import type { Capability } from "@/kernel/contract";
import { sent } from "@/kernel/json";
import type { Kernel } from "@/kernel/kernel";

const text = (value: z.output<z.ZodObject>) => [
  { type: "text" as const, text: JSON.stringify(value) },
];

/** What an agent sees of each effect, said once for every capability. */
const ANNOTATIONS = {
  reads: { readOnlyHint: true, idempotentHint: true },
  keeps: { readOnlyHint: false, idempotentHint: false },
  acts: { readOnlyHint: false, idempotentHint: true },
} as const;

/**
 * What an agent calls it. Somebody's own things carry the prefix that asks a
 * caller with no account to sign in (openCalls.ts).
 */
export function capabilityToolName({
  name,
  needs,
}: Pick<Capability, "name" | "needs">): string {
  return needs ? `buffalo.${name}` : name;
}

/**
 * Any capability as an MCP tool, from what it already says about itself. One
 * this kernel doesn't have, because its gate is shut, is not listed.
 */
export function registerCapabilityTool(
  server: McpServer,
  kernel: Kernel,
  capability: Capability,
): void {
  if (!kernel.get(capability.name)) {
    return;
  }
  const acts = capability.effect === "acts";
  const hints = ANNOTATIONS[capability.effect];
  server.registerTool(
    capabilityToolName(capability),
    {
      title: capability.title,
      description: acts
        ? `${capability.about} Its owner is asked first: you get \`waits\` with the exact words and a link. Give your person the link, and check on it with what_happened.`
        : capability.about,
      inputSchema: capability.input,
      // An agent never holds the owner's key, so asking is all it can do.
      outputSchema: acts ? z.object({ waits: waitsSchema }) : capability.output,
      annotations: {
        ...hints,
        idempotentHint: capability.idempotent ?? hints.idempotentHint,
        openWorldHint: capability.outside ?? acts,
        destructiveHint: false,
      },
    },
    async (input) => {
      try {
        const { output } = await kernel.callByName(
          capability.name,
          sent(input),
        );
        return { content: text(output), structuredContent: output };
      } catch (error) {
        if (error instanceof WaitsForYes) {
          const waiting = { waits: error.waits };
          return { content: text(waiting), structuredContent: waiting };
        }
        throw error;
      }
    },
  );
}
