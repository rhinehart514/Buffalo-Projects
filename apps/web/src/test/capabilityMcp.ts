import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { registerCapabilityTool } from "@/adapters/mcp/capabilityTools";
import type { Capability } from "@/kernel/contract";
import { createKernel } from "@/kernel/kernel";

/** These capabilities as tools of a server a test is putting together. */
export function offer(
  server: McpServer,
  capabilities: readonly Capability[],
  { today, from }: { today: string; from?: string | undefined },
): void {
  const kernel = createKernel({ capabilities, today: () => today, from });
  for (const capability of capabilities) {
    registerCapabilityTool(server, kernel, capability);
  }
}

/** An agent connected to only these capabilities, on this day. */
export async function agentWith(
  capabilities: readonly Capability[],
  today: string,
  from?: string,
): Promise<Client> {
  const server = new McpServer({ name: "test", version: "0.0.0" });
  offer(server, capabilities, { today, from });
  const [mine, theirs] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test-agent", version: "0.0.0" });
  await Promise.all([server.connect(theirs), client.connect(mine)]);
  return client;
}
