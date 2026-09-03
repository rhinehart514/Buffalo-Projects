import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import {
  McpServer,
  ResourceTemplate,
} from "@modelcontextprotocol/sdk/server/mcp.js";

import {
  NETWORK_COMMIT_ANNOTATIONS,
  NETWORK_PREVIEW_ANNOTATIONS,
  PUBLIC_NETWORK_READ_ANNOTATIONS,
} from "./annotations";
import { canonicalizeProtectedResource } from "./auth";
import {
  authorizeNetworkResource,
  requiredScopeForNetworkCommand,
  allowedRolesForNetworkCommand,
  type AuthenticatedMcpPrincipal,
  type ResourceGrantResolver,
} from "./authorization";
import {
  parseNetworkMcpCommitOutput,
  parseNetworkMcpPreviewOutput,
  type NetworkMcpCommandService,
} from "./commands";
import {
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
  networkMcpCommitInputSchema,
  networkMcpCommitOutputSchema,
  networkMcpPreviewInputSchema,
  networkMcpPreviewOutputSchema,
  organizationActivityOutputSchema,
  resolveCanonicalIdentityInputSchema,
  resolveCanonicalIdentityOutputSchema,
  publicCohortSchema,
  publicOrganizationSchema,
  publicSpaceSchema,
  type FindOrganizationInput,
  type FindOrganizationOutput,
  type GetOrganizationInput,
  type GetOrganizationOutput,
  type GetPublicCohortInput,
  type GetPublicCohortOutput,
  type GetSpaceInput,
  type GetSpaceOutput,
  type ListOrganizationActivityInput,
  type ListPublicCohortsInput,
  type ListPublicCohortsOutput,
  type NetworkMcpCommitInput,
  type NetworkMcpPreviewInput,
  type OrganizationActivityOutput,
  type ResolveCanonicalIdentityInput,
  type ResolveCanonicalIdentityOutput,
  type PublicCohort,
  type PublicOrganization,
  type PublicSpace,
} from "./contracts";

/** Public projections are supplied by the owning domain modules. */
export interface PublicNetworkMcpReader {
  findOrganizations(
    input: FindOrganizationInput,
  ): Promise<readonly FindOrganizationOutput["results"][number][]>;
  getOrganization(idOrSlug: string): Promise<PublicOrganization | null>;
  listOrganizationActivity(
    input: ListOrganizationActivityInput,
  ): Promise<OrganizationActivityOutput>;
  getSpace(idOrSlug: string): Promise<PublicSpace | null>;
  listPublicCohorts(
    input: ListPublicCohortsInput,
  ): Promise<readonly ListPublicCohortsOutput["results"][number][]>;
  getPublicCohort(idOrSlug: string): Promise<PublicCohort | null>;
  resolveCanonicalIdentity(
    input: ResolveCanonicalIdentityInput,
  ): Promise<
    Pick<
      ResolveCanonicalIdentityOutput,
      "canonical" | "detailsUrl" | "correctionUrl"
    >
  >;
}

export interface NetworkMcpRequestContext {
  readonly authInfo?: AuthInfo;
  readonly requestId: string;
}

export interface NetworkMcpServerDependencies {
  readonly publicReader: PublicNetworkMcpReader;
  /** Omit only when this installation intentionally serves public MCP. */
  readonly commandService?: NetworkMcpCommandService;
  /** A route's OAuth verifier must provide the subject and scopes. */
  readonly grantResolver?: ResourceGrantResolver;
  readonly resolvePrincipal?: (
    context: NetworkMcpRequestContext,
  ) =>
    | AuthenticatedMcpPrincipal
    | null
    | Promise<AuthenticatedMcpPrincipal | null>;
  /** Exact RFC 8707 resource URI configured for the authenticated endpoint. */
  readonly protectedResource?: string;
  readonly name?: string;
  readonly version?: string;
}

const PUBLIC_INSTRUCTIONS =
  "Public Organization, Space, and intentionally public Cohort reads are source-attributed and read-only. Public MCP never exposes grants, invitations, participant identity, private Cohort context, meeting links, Firebase UIDs, or unpublished fields. Authenticated changes require the protected OAuth transport, an exact resource grant, a revision precondition, and explicit preview confirmation.";

function textResult(output: Record<string, unknown>, summary: string) {
  return {
    structuredContent: output,
    content: [{ type: "text" as const, text: summary }],
  };
}

function resourceContents(
  uri: URL,
  value: PublicOrganization | PublicSpace | PublicCohort,
) {
  const parsed =
    value.kind === "organization"
      ? publicOrganizationSchema.parse(value)
      : value.kind === "space"
        ? publicSpaceSchema.parse(value)
        : publicCohortSchema.parse(value);
  return {
    contents: [
      {
        uri: uri.href,
        mimeType: "application/json",
        text: JSON.stringify(parsed),
      },
    ],
  };
}

function resourceId(variables: Record<string, string | string[]>): string {
  const value = variables["id"];
  if (!value || Array.isArray(value)) {
    throw new Error("Resource identifier is required");
  }
  try {
    return decodeURIComponent(value);
  } catch {
    throw new Error("Invalid resource identifier");
  }
}

function unauthorized(): never {
  // Keep all missing-resource and missing-grant cases indistinguishable at the
  // MCP boundary. Detailed decisions remain available to internal telemetry.
  throw new Error("Unauthorized");
}

async function principalFor(
  dependencies: NetworkMcpServerDependencies,
  context: NetworkMcpRequestContext,
): Promise<AuthenticatedMcpPrincipal> {
  if (!dependencies.resolvePrincipal) {
    return unauthorized();
  }
  const principal = await dependencies.resolvePrincipal(context);
  if (!principal) {
    return unauthorized();
  }
  if (dependencies.protectedResource) {
    const expected = canonicalizeProtectedResource(
      dependencies.protectedResource,
    );
    const actual = canonicalizeProtectedResource(principal.resource);
    if (!expected || !actual || expected !== actual) {
      return unauthorized();
    }
  }
  return principal;
}

async function authorizeCommand(
  dependencies: NetworkMcpServerDependencies,
  command: NetworkMcpPreviewInput["command"],
  context: NetworkMcpRequestContext,
): Promise<AuthenticatedMcpPrincipal> {
  if (!dependencies.commandService || !dependencies.grantResolver) {
    return unauthorized();
  }
  const principal = await principalFor(dependencies, context);
  const decision = await authorizeNetworkResource({
    principal,
    resource: command.resource,
    requiredScopes: [requiredScopeForNetworkCommand(command)],
    allowedRoles: allowedRolesForNetworkCommand(command),
    grantResolver: dependencies.grantResolver,
  });
  if (!decision.allowed) {
    return unauthorized();
  }
  return principal;
}

/**
 * Build the standards-compliant MCP surface without choosing an OAuth
 * provider. The hosting route supplies the verifier and principal resolver.
 */
export function createNetworkMcpServer(
  dependencies: NetworkMcpServerDependencies,
): McpServer {
  const server = new McpServer(
    {
      name: dependencies.name ?? "buffalo-projects-network",
      version: dependencies.version ?? "0.1.0",
    },
    { instructions: PUBLIC_INSTRUCTIONS },
  );

  server.registerTool(
    "network_find_organization",
    {
      title: "Find an Organization",
      description:
        "Find source-backed Organizations without creating an account or tenant.",
      inputSchema: findOrganizationInputSchema,
      outputSchema: findOrganizationOutputSchema,
      annotations: PUBLIC_NETWORK_READ_ANNOTATIONS,
    },
    async (input: FindOrganizationInput) => {
      const parsed = findOrganizationInputSchema.parse(input);
      const results = (
        await dependencies.publicReader.findOrganizations(parsed)
      ).slice(0, parsed.limit);
      const output: FindOrganizationOutput = findOrganizationOutputSchema.parse(
        {
          contractVersion: "1.0.0",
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
      return textResult(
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
      annotations: PUBLIC_NETWORK_READ_ANNOTATIONS,
    },
    async (input: GetOrganizationInput) => {
      const parsed = getOrganizationInputSchema.parse(input);
      const output: GetOrganizationOutput = getOrganizationOutputSchema.parse({
        contractVersion: "1.0.0",
        organization: await dependencies.publicReader.getOrganization(
          parsed.idOrSlug,
        ),
      });
      return textResult(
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
      annotations: PUBLIC_NETWORK_READ_ANNOTATIONS,
    },
    async (input: ListOrganizationActivityInput) => {
      const output = organizationActivityOutputSchema.parse(
        await dependencies.publicReader.listOrganizationActivity(
          listOrganizationActivityInputSchema.parse(input),
        ),
      );
      return textResult(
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
      annotations: PUBLIC_NETWORK_READ_ANNOTATIONS,
    },
    async (input: GetSpaceInput) => {
      const parsed = getSpaceInputSchema.parse(input);
      const output: GetSpaceOutput = getSpaceOutputSchema.parse({
        contractVersion: "1.0.0",
        space: await dependencies.publicReader.getSpace(parsed.idOrSlug),
      });
      return textResult(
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
      annotations: PUBLIC_NETWORK_READ_ANNOTATIONS,
    },
    async (input: ListPublicCohortsInput) => {
      const parsed = listPublicCohortsInputSchema.parse(input);
      const results = (
        await dependencies.publicReader.listPublicCohorts(parsed)
      ).slice(0, parsed.limit);
      const output: ListPublicCohortsOutput =
        listPublicCohortsOutputSchema.parse({
          contractVersion: "1.0.0",
          results,
        });
      return textResult(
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
      annotations: PUBLIC_NETWORK_READ_ANNOTATIONS,
    },
    async (input: GetPublicCohortInput) => {
      const parsed = getPublicCohortInputSchema.parse(input);
      const output: GetPublicCohortOutput = getPublicCohortOutputSchema.parse({
        contractVersion: "1.0.0",
        cohort: await dependencies.publicReader.getPublicCohort(
          parsed.idOrSlug,
        ),
      });
      return textResult(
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
      annotations: PUBLIC_NETWORK_READ_ANNOTATIONS,
    },
    async (input: ResolveCanonicalIdentityInput) => {
      const parsed = resolveCanonicalIdentityInputSchema.parse(input);
      const resolved =
        await dependencies.publicReader.resolveCanonicalIdentity(parsed);
      const output: ResolveCanonicalIdentityOutput =
        resolveCanonicalIdentityOutputSchema.parse({
          contractVersion: "1.0.0",
          requested: parsed,
          ...resolved,
        });
      return textResult(
        output,
        output.canonical
          ? `Resolved ${output.canonical.kind} ${output.canonical.id}.`
          : "No unambiguous canonical identity was found.",
      );
    },
  );

  server.registerTool(
    "network_preview_change",
    {
      title: "Preview a network change",
      description:
        "Preview an Organization, Space, or Cohort mutation. Preview is read-only and never writes, invites, publishes, or changes grants.",
      inputSchema: networkMcpPreviewInputSchema,
      outputSchema: networkMcpPreviewOutputSchema,
      annotations: NETWORK_PREVIEW_ANNOTATIONS,
    },
    async (input: NetworkMcpPreviewInput, extra) => {
      const parsed = networkMcpPreviewInputSchema.parse(input);
      const context: NetworkMcpRequestContext = {
        authInfo: extra.authInfo,
        requestId: String(extra.requestId),
      };
      const principal = await authorizeCommand(
        dependencies,
        parsed.command,
        context,
      );
      const output = parseNetworkMcpPreviewOutput(
        await dependencies.commandService!.preview(parsed, {
          principal,
          requestId: context.requestId,
          now: new Date(),
        }),
      );
      return textResult(
        output,
        `Preview ${output.previewId} is ready for explicit confirmation.`,
      );
    },
  );

  server.registerTool(
    "network_commit_change",
    {
      title: "Commit a network change",
      description:
        "Commit exactly one previously previewed change after explicit confirmation. The server rechecks token scopes, resource grants, revision, and idempotency.",
      inputSchema: networkMcpCommitInputSchema,
      outputSchema: networkMcpCommitOutputSchema,
      annotations: NETWORK_COMMIT_ANNOTATIONS,
    },
    async (input: NetworkMcpCommitInput, extra) => {
      const parsed = networkMcpCommitInputSchema.parse(input);
      const context: NetworkMcpRequestContext = {
        authInfo: extra.authInfo,
        requestId: String(extra.requestId),
      };
      const principal = await authorizeCommand(
        dependencies,
        parsed.command,
        context,
      );
      const output = parseNetworkMcpCommitOutput(
        await dependencies.commandService!.commit(parsed, {
          principal,
          requestId: context.requestId,
          now: new Date(),
        }),
      );
      return textResult(
        output,
        output.status === "replayed"
          ? `The idempotent commit ${output.idempotencyKey} was already applied.`
          : `Committed ${output.operation} at revision ${output.revision.revision}.`,
      );
    },
  );

  server.registerResource(
    "organization",
    new ResourceTemplate("buffalo://organizations/{id}", { list: undefined }),
    {
      title: "Public Organization",
      description: "A source-attributed public Organization projection.",
      mimeType: "application/json",
    },
    async (uri, variables) => {
      const value = await dependencies.publicReader.getOrganization(
        resourceId(variables),
      );
      if (!value) {
        throw new Error("Published Organization resource not found");
      }
      return resourceContents(uri, value);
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
      const value = await dependencies.publicReader.getSpace(
        resourceId(variables),
      );
      if (!value) {
        throw new Error("Published Space resource not found");
      }
      return resourceContents(uri, value);
    },
  );

  server.registerResource(
    "cohort",
    new ResourceTemplate("buffalo://cohorts/{id}", { list: undefined }),
    {
      title: "Public Cohort summary",
      description: "An intentionally public Cohort summary only.",
      mimeType: "application/json",
    },
    async (uri, variables) => {
      const value = await dependencies.publicReader.getPublicCohort(
        resourceId(variables),
      );
      if (!value) {
        throw new Error("Published Cohort resource not found");
      }
      return resourceContents(uri, value);
    },
  );

  return server;
}
