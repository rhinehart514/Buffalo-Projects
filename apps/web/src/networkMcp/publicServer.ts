import "server-only";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import type { PublicNetworkMcpReader } from "./readerContract";
import { registerPublicNetworkReads } from "./registerPublicReads";

import { type CohortRepository } from "@/cohorts/repository";
import { type PublicSpaceResolverDependencies } from "@/composition/publicSpaces";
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
  readonly cohortRepository?: CohortRepository;
  readonly publicSpaceDependencies?: PublicSpaceResolverDependencies;
  readonly organizationRepository?: OrganizationPublicRepository;
  readonly publicReader?: PublicNetworkMcpReader;
}

export const PUBLIC_NETWORK_MCP_IDENTITY = {
  name: "buffalo-projects-public",
  version: "0.1.0",
} as const;

/**
 * Register only public discovery and network reads. `/network-mcp` remains
 * unavailable until an OAuth adapter can establish owner authority.
 */
export function createPublicNetworkMcpServer(
  options: PublicNetworkMcpServerOptions = {},
): McpServer {
  const publicReader =
    options.publicReader ??
    createPublicReader({
      cohortRepository: options.cohortRepository,
      publicSpaceDependencies: options.publicSpaceDependencies,
      organizationRepository: options.organizationRepository,
    });
  const server = new McpServer(PUBLIC_NETWORK_MCP_IDENTITY, {
    instructions:
      "Use get_buffalo_projects_vision for what Buffalo Projects is building and its free Tuesday build nights, find_what_matters for current Buffalo discovery, find_funding_calls and list_federal_buyers for federal grants and contracts reaching Western New York, and the network_* read tools for source-attributed Organizations, operator-approved Spaces, and intentionally public Cohort summaries. Public MCP is accountless and read-only; it never exposes grants, invitations, participant identity, private Cohort context, meeting links, Firebase UIDs, or unpublished fields.",
  });

  registerPublicNetworkReads(server, publicReader);

  server.registerTool(
    "find_what_matters",
    {
      title: "Find what matters in Buffalo",
      description:
        "Find current jobs or events in Buffalo or Western New York from a plain-language request. Returns the typed filters it understood, matching job postings grouped by employer, events, per-result checks of each criterion (met, unmet, or unknown, with its basis), and at most one clarifying question with fixed options; pass the chosen option back as `clarified` to apply it. Paths are absolute URLs. It does not perform the person's work, save the request, or make source-owned decisions.",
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
        content: [
          {
            type: "text" as const,
            text:
              result.results.length === 0
                ? `No current public results matched: ${result.interpretation}.`
                : `Found ${result.results.length} current source-attributed result${result.results.length === 1 ? "" : "s"}: ${result.interpretation}.`,
          },
        ],
      };
    },
  );

  return server;
}
