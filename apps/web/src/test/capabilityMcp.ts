import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { registerCapabilityTool } from "@/adapters/mcp/capabilityTools";
import type { Capability } from "@/kernel/contract";
import { createKernel } from "@/kernel/kernel";

/** An agent connected to only these capabilities, on this day. */
export async function agentWith(
  capabilities: readonly Capability[],
  today: string,
): Promise<Client> {
  const server = new McpServer({ name: "test", version: "0.0.0" });
  const kernel = createKernel({ capabilities, today: () => today });
  for (const capability of capabilities) {
    registerCapabilityTool(server, kernel, capability);
  }
  const [mine, theirs] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test-agent", version: "0.0.0" });
  await Promise.all([server.connect(theirs), client.connect(mine)]);
  return client;
}
