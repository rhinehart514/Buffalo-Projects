import { eventsMcpRouteOptions } from "../api/events/mcp/options";
import {
  JOBS_MCP_DESCRIPTION,
  JOBS_MCP_PATH,
  JOBS_MCP_TOOLS,
} from "../api/jobs/mcp/options";

import { PUBLIC_SITE_URL, publicPageUrl } from "@/lib/publicPages";
import { SITE_STATEMENT } from "@/lib/siteIdentity";
import { PUBLIC_NETWORK_MCP_IDENTITY } from "@/networkMcp/publicServer";

/**
 * MCP server card for `/.well-known/mcp/server-card.json` and
 * `/.well-known/mcp.json`. Names, paths, descriptions and tool lists come
 * from the route options the servers themselves are built from. The network
 * server's tools are not copied here; they change with its registrations, so
 * the card points at the capability manifest that reflects them.
 */
export function publicMcpServerCard() {
  return {
    $schema:
      "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
    name: "com.buffaloprojects/network",
    title: "Buffalo Projects public MCP",
    version: PUBLIC_NETWORK_MCP_IDENTITY.version,
    description: SITE_STATEMENT,
    websiteUrl: PUBLIC_SITE_URL,
    documentationUrl: publicPageUrl("/developers"),
    privacyPolicyUrl: publicPageUrl("/legal/privacy"),
    termsOfServiceUrl: publicPageUrl("/legal/terms"),
    capabilitiesUrl: publicPageUrl("/.well-known/buffalo-capabilities.json"),
    remotes: [{ type: "streamable-http", url: publicPageUrl("/mcp") }],
    authentication: { required: false },
    servers: [
      {
        name: "com.buffaloprojects/jobs",
        title: "Buffalo Jobs MCP",
        description: JOBS_MCP_DESCRIPTION,
        tools: [...JOBS_MCP_TOOLS],
        remotes: [
          { type: "streamable-http", url: publicPageUrl(JOBS_MCP_PATH) },
        ],
      },
      {
        name: "com.buffaloprojects/events",
        title: "Buffalo Events MCP",
        description: eventsMcpRouteOptions.description,
        tools: [...eventsMcpRouteOptions.tools],
        remotes: [
          {
            type: "streamable-http",
            url: publicPageUrl(eventsMcpRouteOptions.path),
          },
        ],
      },
    ],
  };
}

export function serverCardResponse(): Response {
  return Response.json(publicMcpServerCard(), {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=0, s-maxage=3600, must-revalidate",
    },
  });
}
