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
  getPublicCohortInputSchema,
  getPublicCohortOutputSchema,
  getSpaceInputSchema,
  getSpaceOutputSchema,
  listOrganizationActivityInputSchema,
  listPublicCohortsInputSchema,
  listPublicCohortsOutputSchema,
  organizationActivityOutputSchema,
  resolveCanonicalIdentityInputSchema,
  resolveCanonicalIdentityOutputSchema,
  type FindOrganizationInput,
  type FindOrganizationOutput,
  type GetOrganizationInput,
  type GetOrganizationOutput,
  type GetPublicCohortInput,
  type GetSpaceInput,
  type GetSpaceOutput,
  type ListOrganizationActivityInput,
  type ListPublicCohortsInput,
  type ListPublicCohortsOutput,
  type ResolveCanonicalIdentityOutput,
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
    "network_find_organization",
    {
      title: "Find an Organization",
      description:
        "Find source-backed Organizations without creating an account or tenant.",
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
    "network_get_organization",
    {
      title: "Inspect an Organization",
      description:
        "Inspect one public Organization and its source-backed activity, Spaces, and public Cohort summaries.",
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
    "network_list_organization_activity",
    {
      title: "List Organization activity",
      description:
        "List current source-backed Jobs, Events, Spaces, and intentionally public Cohorts related to an Organization.",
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

  server.registerTool(
    "network_get_space",
    {
      title: "Inspect a Space",
      description:
        "Inspect operator-approved public Space facts, access summary, capabilities, availability, and correction route.",
      inputSchema: getSpaceInputSchema,
      outputSchema: getSpaceOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (input: GetSpaceInput) => {
      const parsed = getSpaceInputSchema.parse(input);
      const output: GetSpaceOutput = getSpaceOutputSchema.parse({
        contractVersion: NETWORK_MCP_CONTRACT_VERSION,
        space: await publicReader.getSpace(parsed.idOrSlug),
      });
      return publicTextResult(
        output,
        output.space
          ? `Loaded published Space ${output.space.name}.`
          : "No published Space matched that identifier.",
      );
    },
  );

  server.registerTool(
    "network_list_public_cohorts",
    {
      title: "Discover public Cohorts",
      description:
        "Discover Cohorts that deliberately publish a summary; private Cohort context is never returned.",
      inputSchema: listPublicCohortsInputSchema,
      outputSchema: listPublicCohortsOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (input: ListPublicCohortsInput) => {
      const parsed = listPublicCohortsInputSchema.parse(input);
      const results = (await publicReader.listPublicCohorts(parsed)).slice(
        0,
        parsed.limit,
      );
      const output: ListPublicCohortsOutput =
        listPublicCohortsOutputSchema.parse({
          contractVersion: NETWORK_MCP_CONTRACT_VERSION,
          results,
        });
      return publicTextResult(
        output,
        output.results.length
          ? `Found ${output.results.length} intentionally public Cohort summary${output.results.length === 1 ? "" : "ies"}.`
          : "No intentionally public Cohort summary matched that query.",
      );
    },
  );

  server.registerTool(
    "network_get_public_cohort",
    {
      title: "Inspect a public Cohort",
      description:
        "Inspect an intentionally public Cohort summary without exposing roster, meeting links, or private work.",
      inputSchema: getPublicCohortInputSchema,
      outputSchema: getPublicCohortOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (input: GetPublicCohortInput) => {
      const parsed = getPublicCohortInputSchema.parse(input);
      const output = getPublicCohortOutputSchema.parse({
        contractVersion: NETWORK_MCP_CONTRACT_VERSION,
        cohort: await publicReader.getPublicCohort(parsed.idOrSlug),
      });
      return publicTextResult(
        output,
        output.cohort
          ? `Loaded public Cohort ${output.cohort.name}.`
          : "No intentionally public Cohort matched that identifier.",
      );
    },
  );

  server.registerTool(
    "network_resolve_canonical_identity",
    {
      title: "Resolve a canonical identity",
      description:
        "Resolve an Organization, Space, or Cohort identifier without merging ambiguous identities.",
      inputSchema: resolveCanonicalIdentityInputSchema,
      outputSchema: resolveCanonicalIdentityOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (input) => {
      const parsed = resolveCanonicalIdentityInputSchema.parse(input);
      const resolved = await publicReader.resolveCanonicalIdentity(parsed);
      const output: ResolveCanonicalIdentityOutput =
        resolveCanonicalIdentityOutputSchema.parse({
          contractVersion: NETWORK_MCP_CONTRACT_VERSION,
          requested: parsed,
          ...resolved,
        });
      return publicTextResult(
        output,
        output.canonical
          ? `Resolved ${output.canonical.kind} ${output.canonical.id}.`
          : "No unambiguous canonical identity was found.",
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

  server.registerResource(
    "space",
    new ResourceTemplate("buffalo://spaces/{id}", { list: undefined }),
    {
      title: "Public Space",
      description: "Operator-approved public Space facts.",
      mimeType: "application/json",
    },
    async (uri, variables) => {
      const value = await publicReader.getSpace(publicResourceId(variables));
      if (!value) {
        throw new Error("Published Space resource not found");
      }
      return publicResourceContents(uri, value);
    },
  );

  server.registerResource(
    "cohort",
    new ResourceTemplate("buffalo://cohorts/{id}", {
      list: undefined,
      complete: {
        id: completePublished((query) =>
          publicReader.listPublicCohorts({ query, limit: COMPLETION_LIMIT }),
        ),
      },
    }),
    {
      title: "Public Cohort summary",
      description: "An intentionally public Cohort summary only.",
      mimeType: "application/json",
    },
    async (uri, variables) => {
      const value = await publicReader.getPublicCohort(
        publicResourceId(variables),
      );
      if (!value) {
        throw new Error("Published Cohort resource not found");
      }
      return publicResourceContents(uri, value);
    },
  );
}
