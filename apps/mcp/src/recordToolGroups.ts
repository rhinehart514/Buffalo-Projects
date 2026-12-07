import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

/**
 * The record's tools beyond the core ones in recordTools.ts, one register
 * function per capability, each in its own file. Add a line per capability.
 */
const GROUPS: readonly ((server: McpServer) => void)[] = [];

export function registerRecordToolGroups(server: McpServer): void {
  for (const register of GROUPS) {
    register(server);
  }
}
