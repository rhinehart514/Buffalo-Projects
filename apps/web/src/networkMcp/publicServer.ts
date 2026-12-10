import "server-only";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { PublicNetworkMcpReader } from "./readerContract";
import { registerPublicNetworkReads } from "./registerPublicReads";

import {
  findWhatMatters,
  findWhatMattersInputSchema,
  findWhatMattersOutputSchema,
  type FindWhatMattersDependencies,
  type FindWhatMattersInput,
} from "@/map/publicMcp";
import { createPublicReader } from "@/networkMcp/publicReader";
import { type OrganizationPublicRepository } from "@/organizations/capabilities";

export interface PublicNetworkMcpServerOptions {
  discoveryDependencies?: FindWhatMattersDependencies;
  readonly organizationRepository?: OrganizationPublicRepository;
  readonly publicReader?: PublicNetworkMcpReader;
}

/**
 * The one name and version for `/mcp`: initialize serverInfo, the server card
 * at /.well-known/mcp.json and server.json (the MCP Registry entry) all read
 * or are checked against this. The registry name is GitHub-namespaced and
 * can't move without a new listing, so every surface uses it.
 */
export const PUBLIC_NETWORK_MCP_IDENTITY = {
  name: "io.github.rhinehart514/buffalo-projects",
  title: "Buffalo Projects",
  version: "1.2.0",
} as const;

export const PUBLIC_MCP_DESCRIPTION =
  "Free, sourced Buffalo and Western New York jobs, events, startup funding and projects. No key.";

/** Register only public discovery and Organization reads. */
export function createPublicNetworkMcpServer(
  options: PublicNetworkMcpServerOptions = {},
): McpServer {
  const publicReader =
    options.publicReader ??
    createPublicReader({
      organizationRepository: options.organizationRepository,
    });
  const server = new McpServer(PUBLIC_NETWORK_MCP_IDENTITY, {
    instructions:
      "Use get_buffalo_projects_vision for what Buffalo Projects is building and its free Tuesday build nights, find_what_matters for current Buffalo discovery, get_jobs_report for the monthly jobs report and WNY tech hiring editions, get_pay_by_role for the pay employers post by role, find_funding_calls and list_federal_buyers for federal grants and contracts reaching Western New York, and find_organizations, get_organization and list_organization_activity for source-attributed Organizations with their Jobs and Events. Public MCP is accountless and read-only; it never exposes grants, invitations, participant identity, meeting links, Firebase UIDs, or unpublished fields.",
  });

  registerPublicNetworkReads(server, publicReader);

  server.registerTool(
    "find_what_matters",
    {
      title: "Find what matters in Buffalo",
      description:
        "Find current jobs or events in Buffalo or Western New York from a plain-language request. Returns the typed filters it understood, matching job postings grouped by employer, events, per-result checks of each criterion (met, unmet, or unknown, with its basis), and at most one clarifying question with fixed options; pass the chosen option back as `clarified` to apply it. Paths are absolute URLs. It does not perform the person's work, save the request, or make source-owned decisions. For jobs alone use search_jobs (more filters and an employer tally); for events alone use search_events.",
      inputSchema: findWhatMattersInputSchema,
      outputSchema: findWhatMattersOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (input: FindWhatMattersInput) => {
      const result = await findWhatMatters(
        input,
        options.discoveryDependencies,
      );
      return {
        structuredContent: result,
        content: [{ type: "text" as const, text: JSON.stringify(result) }],
      };
    },
  );

  return server;
}
