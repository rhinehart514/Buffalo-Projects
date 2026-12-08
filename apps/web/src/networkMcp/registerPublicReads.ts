import "server-only";

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  NETWORK_MCP_CONTRACT_VERSION,
  findOrganizationInputSchema,
  findOrganizationOutputSchema,
  getOrganizationInputSchema,
  getOrganizationOutputSchema,
  listOrganizationActivityInputSchema,
  organizationActivityOutputSchema,
  type FindOrganizationInput,
  type FindOrganizationOutput,
  type GetOrganizationInput,
  type GetOrganizationOutput,
  type ListOrganizationActivityInput,
} from "./contracts";
import type { PublicNetworkMcpReader } from "./readerContract";

import { publicResourceContents } from "@/networkMcp/publicResourceContents";

function publicTextResult<T extends object>(output: T, summary: string) {
  return {
    structuredContent: output,
    content: [{ type: "text" as const, text: summary }],
  };
}

function publicResourceId(
  variables: Record<string, string | string[]>,
): string {
  const value = z.string().min(1).safeParse(variables["id"]);
  if (!value.success) {
    throw new Error("Resource identifier is required");
  }
  try {
    return decodeURIComponent(value.data);
  } catch {
    throw new Error("Invalid resource identifier");
  }
}

const COMPLETION_LIMIT = 10;

/**
 * Completion values for a `{id}` template variable: slugs of published
 * records whose name matches what the agent has typed so far. Agents then
 * read a real record instead of guessing an identifier.
 */
function completePublished(
  search: (query: string) => Promise<readonly { slug: string }[]>,
) {
  return async (value: string): Promise<string[]> => {
    const query = value.trim().slice(0, 240);
    if (query.length === 0) {
      return [];
    }
    try {
      const results = await search(query);
      return [...new Set(results.map((result) => result.slug))].slice(
        0,
        COMPLETION_LIMIT,
      );
    } catch {
      return [];
    }
  };
}

export function registerPublicNetworkReads(
  server: McpServer,
  publicReader: PublicNetworkMcpReader,
): void {
  server.registerTool(
    "find_organizations",
    {
      title: "Find Organizations",
      description:
        "Find source-backed Buffalo and WNY Organizations by name, alias, description or website. Read-only and accountless.",
      inputSchema: findOrganizationInputSchema,
      outputSchema: findOrganizationOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (input: FindOrganizationInput) => {
      const parsed = findOrganizationInputSchema.parse(input);
      const results = (await publicReader.findOrganizations(parsed)).slice(
        0,
        parsed.limit,
      );
      const output: FindOrganizationOutput = findOrganizationOutputSchema.parse(
        {
          contractVersion: NETWORK_MCP_CONTRACT_VERSION,
          query: parsed.query,
          results,
          boundaries: {
            sourceOwnership:
              "Sources retain authority over their Jobs, Events, rules, and decisions.",
            privacy:
              "This read is accountless and does not create, save, or publish private work.",
          },
        },
      );
      return publicTextResult(
        output,
        output.results.length
          ? `Found ${output.results.length} published Organization result${output.results.length === 1 ? "" : "s"}.`
          : "No published Organization matched that query.",
      );
    },
  );

  server.registerTool(
    "get_organization",
    {
      title: "Get an Organization",
      description:
        "Get one public Organization with its sources and the current Jobs and Events those sources state.",
      inputSchema: getOrganizationInputSchema,
      outputSchema: getOrganizationOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (input: GetOrganizationInput) => {
      const parsed = getOrganizationInputSchema.parse(input);
      const output: GetOrganizationOutput = getOrganizationOutputSchema.parse({
        contractVersion: NETWORK_MCP_CONTRACT_VERSION,
        organization: await publicReader.getOrganization(parsed.idOrSlug),
      });
      return publicTextResult(
        output,
        output.organization
          ? `Loaded published Organization ${output.organization.name}.`
          : "No published Organization matched that identifier.",
      );
    },
  );

  server.registerTool(
    "list_organization_activity",
    {
      title: "List Organization activity",
      description:
        "List the current source-backed Jobs and Events of one Organization.",
      inputSchema: listOrganizationActivityInputSchema,
      outputSchema: organizationActivityOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (input: ListOrganizationActivityInput) => {
      const output = organizationActivityOutputSchema.parse(
        await publicReader.listOrganizationActivity(
          listOrganizationActivityInputSchema.parse(input),
        ),
      );
      return publicTextResult(
        output,
        `Loaded public activity for Organization ${output.organizationId}.`,
      );
    },
  );

  server.registerResource(
    "organization",
    new ResourceTemplate("buffalo://organizations/{id}", {
      list: undefined,
      complete: {
        id: completePublished((query) =>
          publicReader.findOrganizations({ query, limit: COMPLETION_LIMIT }),
        ),
      },
    }),
    {
      title: "Public Organization",
      description: "A source-attributed public Organization projection.",
      mimeType: "application/json",
    },
    async (uri, variables) => {
      const value = await publicReader.getOrganization(
        publicResourceId(variables),
      );
      if (!value) {
        throw new Error("Published Organization resource not found");
      }
      return publicResourceContents(uri, value);
    },
  );
}
