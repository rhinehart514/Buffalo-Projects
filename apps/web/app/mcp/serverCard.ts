import { eventsMcpRouteOptions } from "../api/events/mcp/options";
import {
  JOBS_MCP_DESCRIPTION,
  JOBS_MCP_PATH,
  JOBS_MCP_TOOLS,
} from "../api/jobs/mcp/options";

import { PUBLIC_SITE_URL, publicPageUrl } from "@/lib/publicPages";
import {
  PUBLIC_MCP_DESCRIPTION,
  PUBLIC_NETWORK_MCP_IDENTITY,
} from "@/networkMcp/publicServer";

/**
 * The tools `/mcp` registers, for the card, llms.txt and the agent pages.
 * publicServer.test.ts fails when this and tools/list disagree. Intelligence
 * tools register only behind BUFFALO_INTELLIGENCE_ENABLED and are left out.
 */
export const PUBLIC_MCP_TOOLS = [
  "find_what_matters",
  "find_organizations",
  "get_organization",
  "list_organization_activity",
  "search_jobs",
  "get_job",
  "list_job_sources",
  "get_jobs_report",
  "get_pay_by_role",
  "search_events",
  "get_event",
  "get_event_history",
  "list_event_sources",
  "show_buffalo_opportunities",
  "search_funding",
  "check_funding_fit",
  "get_funding_program",
  "find_funding_calls",
  "list_federal_buyers",
  "check_project_address",
  "get_buffalo_projects_vision",
] as const;

/**
 * MCP server card for `/.well-known/mcp/server-card.json` and
 * `/.well-known/mcp.json`. Name, version and description are the ones
 * initialize returns and server.json lists; paths, descriptions and tool
 * lists come from the route options the servers are built from.
 */
export function publicMcpServerCard() {
  return {
    $schema:
      "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
    name: PUBLIC_NETWORK_MCP_IDENTITY.name,
    title: PUBLIC_NETWORK_MCP_IDENTITY.title,
    version: PUBLIC_NETWORK_MCP_IDENTITY.version,
    description: PUBLIC_MCP_DESCRIPTION,
    websiteUrl: PUBLIC_SITE_URL,
    documentationUrl: publicPageUrl("/developers"),
    privacyPolicyUrl: publicPageUrl("/legal/privacy"),
    termsOfServiceUrl: publicPageUrl("/legal/terms"),
    capabilitiesUrl: publicPageUrl("/.well-known/buffalo-capabilities.json"),
    remotes: [{ type: "streamable-http", url: publicPageUrl("/mcp") }],
    authentication: { required: false },
    tools: [...PUBLIC_MCP_TOOLS],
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
