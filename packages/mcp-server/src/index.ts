#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { BuffaloProjectsClient } from "./api.js";
import { registerTools } from "./tools.js";

const API_KEY = process.env["BUFFALO_PROJECTS_API_KEY"];
const API_URL =
  process.env["BUFFALO_PROJECTS_API_URL"] ?? "https://buffaloprojects.com";

if (!API_KEY) {
  console.error(
    "Error: BUFFALO_PROJECTS_API_KEY environment variable is required.\n\n" +
      "Get your API key at: https://buffaloprojects.com/dashboard/settings\n\n" +
      "Then install with:\n" +
      "  claude mcp add --env BUFFALO_PROJECTS_API_KEY=your_key buffalo-projects -- npx -y @buffalo-projects/mcp-server",
  );
  process.exit(1);
}

const client = new BuffaloProjectsClient(API_KEY, API_URL);

const server = new McpServer({
  name: "buffalo-projects",
  version: "0.1.0",
});

registerTools(server, client);

const transport = new StdioServerTransport();
await server.connect(transport);
