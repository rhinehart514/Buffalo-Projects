import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";

import {
  createNetworkMcpServer,
  type NetworkMcpServerDependencies,
  type PublicNetworkMcpReader,
} from "./server";
import type {
  NetworkMcpCommitOutput,
  NetworkMcpPreviewOutput,
  PublicCohort,
  PublicOrganization,
  PublicSpace,
} from "./contracts";
import type { AuthenticatedMcpPrincipal, NetworkGrant } from "./authorization";
import type { NetworkMcpCommandService } from "./commands";

const protectedResource = "https://buffaloprojects.com/network-mcp";
const organizationRef = {
  kind: "organization" as const,
  id: "organization:one",
};
const spaceRef = { kind: "space" as const, id: "space:one" };
const cohortRef = { kind: "cohort" as const, id: "cohort:one" };

const source = {
  id: "source:one",
  name: "Source One",
  url: "https://source.example",
  correctionUrl: "https://source.example/corrections",
  observedAt: "2026-09-01T00:00:00.000Z",
  freshness: "current" as const,
};

const organization = {
  contractVersion: "1.0.0" as const,
  kind: "organization" as const,
  id: organizationRef.id,
  slug: "organization-one",
  name: "Organization One",
  summary: "A source-backed Organization.",
  canonicalUrl: "https://organization.example",
  participationUrl: "https://organization.example/participate",
  detailsUrl: "https://buffaloprojects.com/organizations/one",
  correctionUrl: "https://buffaloprojects.com/corrections/organization-one",
  sources: [source],
  freshness: {
    status: "current" as const,
    observedAt: "2026-09-01T00:00:00.000Z",
    explanation: "The source was observed recently.",
  },
  placements: [],
  jobs: [],
  events: [],
  spaces: [],
  cohorts: [],
} satisfies PublicOrganization;

const organizationCard = {
  contractVersion: organization.contractVersion,
  kind: organization.kind,
  id: organization.id,
  slug: organization.slug,
  name: organization.name,
  summary: organization.summary,
  canonicalUrl: organization.canonicalUrl,
  detailsUrl: organization.detailsUrl,
  correctionUrl: organization.correctionUrl,
  sourceCount: organization.sources.length,
  freshness: organization.freshness,
};

const space = {
  contractVersion: "1.0.0" as const,
  kind: "space" as const,
  id: spaceRef.id,
  slug: "space-one",
  name: "Space One",
  status: "active" as const,
  operator: { id: organization.id, name: organization.name },
  place: { id: "place:one", label: "Place One", address: "1 Main Street" },
  summary: "An operator-approved Space.",
  accessSummary: "Ask the operator about access.",
  capabilities: ["tables"],
  availability: ["Weekdays"],
  policies: ["Respect the space."],
  detailsUrl: "https://buffaloprojects.com/spaces/one",
  requestUrl: "https://buffaloprojects.com/spaces/one/request",
  correctionUrl: null,
  sources: [source],
  freshness: organization.freshness,
} satisfies PublicSpace;

const cohort = {
  contractVersion: "1.0.0" as const,
  kind: "cohort" as const,
  id: cohortRef.id,
  slug: "cohort-one",
  name: "Cohort One",
  summary: "An intentionally public Cohort.",
  status: "active" as const,
  visibility: "public_summary" as const,
  participantCount: 4,
  detailsUrl: "https://buffaloprojects.com/cohorts/one",
  correctionUrl: null,
  freshness: organization.freshness,
} satisfies PublicCohort;

const principal: AuthenticatedMcpPrincipal = {
  subject: "person:one",
  clientId: "client:one",
  scopes: ["organizations:write", "spaces:write", "cohorts:write"],
  resource: protectedResource,
};

const grant: NetworkGrant = {
  id: "grant:one",
  resource: organizationRef,
  subject: principal.subject,
  role: "steward",
  issuer: "person:owner",
  scopes: ["organizations:write"],
  status: "active",
  effectiveAt: "2026-01-01T00:00:00.000Z",
  expiresAt: null,
  revokedAt: null,
};

const previewOutput: NetworkMcpPreviewOutput = {
  contractVersion: "1.0.0",
  previewId: "preview:one",
  previewDigest: "a".repeat(64),
  resource: organizationRef,
  operation: "organization.publish",
  baseRevision: 3,
  proposedRevision: 4,
  changedFields: ["lifecycle"],
  publicImpact: "publication",
  warnings: ["This changes the public projection."],
  expiresAt: "2026-12-31T23:59:00.000Z",
  requiresConfirmation: true,
};

const commitOutput: NetworkMcpCommitOutput = {
  contractVersion: "1.0.0",
  status: "committed",
  resource: organizationRef,
  operation: "organization.publish",
  idempotencyKey: "request:one",
  revision: {
    id: "revision:one",
    resource: organizationRef,
    revision: 4,
    actor: principal.subject,
    reason: "Published through the network MCP.",
    changedFields: ["lifecycle"],
    requestId: "request:one",
    sourceRefs: [],
    committedAt: "2026-09-03T00:00:00.000Z",
  },
  publicImpact: "publication",
  invalidationTags: ["organization:one"],
};

function makeReader(): PublicNetworkMcpReader {
  return {
    findOrganizations: async (input) =>
      input.query === "missing" ? [] : [organizationCard, organizationCard],
    getOrganization: async (idOrSlug) =>
      idOrSlug === organization.id || idOrSlug === organization.slug
        ? organization
        : null,
    listOrganizationActivity: async (input) => ({
      contractVersion: "1.0.0",
      organizationId: input.organizationId,
      jobs: [],
      events: [],
      spaces: [
        {
          id: space.id,
          slug: space.slug,
          name: space.name,
          status: space.status,
          detailsUrl: space.detailsUrl,
        },
      ],
      cohorts: [
        {
          id: cohort.id,
          slug: cohort.slug,
          name: cohort.name,
          summary: cohort.summary,
          status: cohort.status,
          visibility: cohort.visibility,
          participantCount: cohort.participantCount,
          detailsUrl: cohort.detailsUrl,
          correctionUrl: cohort.correctionUrl,
        },
      ],
    }),
    getSpace: async (idOrSlug) =>
      idOrSlug === space.id || idOrSlug === space.slug ? space : null,
    listPublicCohorts: async (input) =>
      input.query === "missing"
        ? []
        : [
            {
              id: cohort.id,
              slug: cohort.slug,
              name: cohort.name,
              summary: cohort.summary,
              status: cohort.status,
              visibility: cohort.visibility,
              participantCount: cohort.participantCount,
              detailsUrl: cohort.detailsUrl,
              correctionUrl: cohort.correctionUrl,
            },
          ],
    getPublicCohort: async (idOrSlug) =>
      idOrSlug === cohort.id || idOrSlug === cohort.slug ? cohort : null,
    resolveCanonicalIdentity: async (input) =>
      input.kind === "organization" &&
      (input.idOrSlug === organization.id ||
        input.idOrSlug === organization.slug)
        ? {
            canonical: organizationRef,
            detailsUrl: organization.detailsUrl,
            correctionUrl: organization.correctionUrl,
          }
        : { canonical: null, detailsUrl: null, correctionUrl: null },
  };
}

function makeDependencies(
  overrides: Partial<NetworkMcpServerDependencies> = {},
): NetworkMcpServerDependencies {
  return { publicReader: makeReader(), ...overrides };
}

async function connect(dependencies: NetworkMcpServerDependencies) {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const server = createNetworkMcpServer(dependencies);
  const client = new Client({ name: "network-test-client", version: "1.0.0" });
  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ]);
  return { client, server };
}

async function closeConnection(
  connection: Awaited<ReturnType<typeof connect>>,
) {
  await Promise.all([connection.client.close(), connection.server.close()]);
}

describe("network MCP server contract", () => {
  it("lists the public read and protected change surface", async () => {
    const connection = await connect(
      makeDependencies({ name: "test-network", version: "2.0.0" }),
    );

    try {
      const tools = await connection.client.listTools();
      const names = tools.tools.map((tool) => tool.name);

      expect(names).toEqual([
        "network_find_organization",
        "network_get_organization",
        "network_list_organization_activity",
        "network_get_space",
        "network_list_public_cohorts",
        "network_get_public_cohort",
        "network_resolve_canonical_identity",
        "network_preview_change",
        "network_commit_change",
      ]);
      expect(
        tools.tools.find((tool) => tool.name === "network_preview_change")
          ?.annotations,
      ).toMatchObject({ readOnlyHint: true, destructiveHint: false });

      const templates = await connection.client.listResourceTemplates();
      expect(
        templates.resourceTemplates.map((template) => template.name),
      ).toEqual(["organization", "space", "cohort"]);
    } finally {
      await closeConnection(connection);
    }
  });

  it("serves every public tool through the client protocol", async () => {
    const connection = await connect(makeDependencies());

    try {
      const found = await connection.client.callTool({
        name: "network_find_organization",
        arguments: { query: "organization", limit: 1 },
      });
      expect(found.isError).not.toBe(true);
      expect(found.structuredContent).toMatchObject({
        query: "organization",
        results: [{ id: organization.id }],
      });
      expect(found.content).toEqual([
        { type: "text", text: "Found 1 published Organization result." },
      ]);
      const noOrganizations = await connection.client.callTool({
        name: "network_find_organization",
        arguments: { query: "missing", limit: 1 },
      });
      expect(noOrganizations.content).toEqual([
        { type: "text", text: "No published Organization matched that query." },
      ]);

      const organizationResult = await connection.client.callTool({
        name: "network_get_organization",
        arguments: { idOrSlug: organization.slug },
      });
      expect(organizationResult.structuredContent).toMatchObject({
        organization,
      });
      const organizationMissing = await connection.client.callTool({
        name: "network_get_organization",
        arguments: { idOrSlug: "organization:missing" },
      });
      expect(organizationMissing.structuredContent).toEqual({
        contractVersion: "1.0.0",
        organization: null,
      });

      const activity = await connection.client.callTool({
        name: "network_list_organization_activity",
        arguments: { organizationId: organization.id, include: ["spaces"] },
      });
      expect(activity.structuredContent).toMatchObject({
        organizationId: organization.id,
        spaces: [{ id: space.id }],
      });

      const spaceResult = await connection.client.callTool({
        name: "network_get_space",
        arguments: { idOrSlug: space.slug },
      });
      expect(spaceResult.structuredContent).toMatchObject({ space });
      const spaceMissing = await connection.client.callTool({
        name: "network_get_space",
        arguments: { idOrSlug: "space:missing" },
      });
      expect(spaceMissing.structuredContent).toEqual({
        contractVersion: "1.0.0",
        space: null,
      });

      const cohorts = await connection.client.callTool({
        name: "network_list_public_cohorts",
        arguments: { query: "cohort", limit: 20 },
      });
      expect(cohorts.structuredContent).toMatchObject({
        results: [{ id: cohort.id }],
      });
      const noCohorts = await connection.client.callTool({
        name: "network_list_public_cohorts",
        arguments: { query: "missing", limit: 20 },
      });
      expect(noCohorts.content).toEqual([
        {
          type: "text",
          text: "No intentionally public Cohort summary matched that query.",
        },
      ]);
      const cohortResult = await connection.client.callTool({
        name: "network_get_public_cohort",
        arguments: { idOrSlug: cohort.slug },
      });
      expect(cohortResult.structuredContent).toMatchObject({ cohort });
      const cohortMissing = await connection.client.callTool({
        name: "network_get_public_cohort",
        arguments: { idOrSlug: "cohort:missing" },
      });
      expect(cohortMissing.structuredContent).toEqual({
        contractVersion: "1.0.0",
        cohort: null,
      });

      const resolved = await connection.client.callTool({
        name: "network_resolve_canonical_identity",
        arguments: { kind: "organization", idOrSlug: organization.slug },
      });
      expect(resolved.structuredContent).toMatchObject({
        canonical: organizationRef,
        detailsUrl: organization.detailsUrl,
      });
      const unresolved = await connection.client.callTool({
        name: "network_resolve_canonical_identity",
        arguments: { kind: "space", idOrSlug: "ambiguous" },
      });
      expect(unresolved.structuredContent).toMatchObject({ canonical: null });
    } finally {
      await closeConnection(connection);
    }
  });

  it("reads public resources and reports missing projections", async () => {
    const connection = await connect(makeDependencies());

    try {
      const organizationResource = await connection.client.readResource({
        uri: "buffalo://organizations/organization%3Aone",
      });
      expect(organizationResource.contents[0]).toMatchObject({
        mimeType: "application/json",
        uri: "buffalo://organizations/organization%3Aone",
      });
      expect(organizationResource.contents[0]).toMatchObject({
        text: expect.stringContaining("Organization One"),
      });

      const spaceResource = await connection.client.readResource({
        uri: "buffalo://spaces/space%3Aone",
      });
      expect(spaceResource.contents[0]).toMatchObject({
        text: expect.stringContaining("Space One"),
      });

      const cohortResource = await connection.client.readResource({
        uri: "buffalo://cohorts/cohort%3Aone",
      });
      expect(cohortResource.contents[0]).toMatchObject({
        text: expect.stringContaining("Cohort One"),
      });

      await expect(
        connection.client.readResource({
          uri: "buffalo://organizations/organization%3Amissing",
        }),
      ).rejects.toThrow("Published Organization resource not found");
      await expect(
        connection.client.readResource({
          uri: "buffalo://spaces/space%3Amissing",
        }),
      ).rejects.toThrow("Published Space resource not found");
      await expect(
        connection.client.readResource({
          uri: "buffalo://cohorts/cohort%3Amissing",
        }),
      ).rejects.toThrow("Published Cohort resource not found");
      await expect(
        connection.client.readResource({
          uri: "buffalo://organizations/organization%ZZ",
        }),
      ).rejects.toThrow("Invalid resource identifier");
      await expect(
        connection.client.readResource({
          uri: "buffalo://organizations/",
        }),
      ).rejects.toThrow();
    } finally {
      await closeConnection(connection);
    }
  });

  it("requires a verified principal and resource grant for changes", async () => {
    const service: NetworkMcpCommandService = {
      preview: async () => previewOutput,
      commit: async () => commitOutput,
    };
    const input = {
      command: {
        operation: "organization.publish" as const,
        resource: organizationRef,
      },
      expectedRevision: 3,
      idempotencyKey: "request:one",
    };

    const missingDependencies = await connect(makeDependencies());
    try {
      const result = await missingDependencies.client.callTool({
        name: "network_preview_change",
        arguments: input,
      });
      expect(result.isError).toBe(true);
      expect(result.content).toEqual([{ type: "text", text: "Unauthorized" }]);
    } finally {
      await closeConnection(missingDependencies);
    }

    const missingPrincipal = await connect(
      makeDependencies({
        commandService: service,
        grantResolver: { resolveGrant: async () => grant },
      }),
    );
    try {
      const result = await missingPrincipal.client.callTool({
        name: "network_preview_change",
        arguments: input,
      });
      expect(result.isError).toBe(true);
    } finally {
      await closeConnection(missingPrincipal);
    }

    const nullPrincipal = await connect(
      makeDependencies({
        commandService: service,
        grantResolver: { resolveGrant: async () => grant },
        resolvePrincipal: async () => null,
      }),
    );
    try {
      const result = await nullPrincipal.client.callTool({
        name: "network_preview_change",
        arguments: input,
      });
      expect(result.isError).toBe(true);
    } finally {
      await closeConnection(nullPrincipal);
    }

    const denied = await connect(
      makeDependencies({
        commandService: service,
        protectedResource,
        resolvePrincipal: async () => ({
          ...principal,
          resource: "https://other.example/mcp",
        }),
        grantResolver: {
          resolveGrant: async () => grant,
        },
      }),
    );
    try {
      const result = await denied.client.callTool({
        name: "network_preview_change",
        arguments: input,
      });
      expect(result.isError).toBe(true);
      expect(result.content).toEqual([{ type: "text", text: "Unauthorized" }]);
    } finally {
      await closeConnection(denied);
    }

    const noGrant = await connect(
      makeDependencies({
        commandService: service,
        protectedResource,
        resolvePrincipal: async () => principal,
        grantResolver: { resolveGrant: async () => null },
      }),
    );
    try {
      const result = await noGrant.client.callTool({
        name: "network_preview_change",
        arguments: input,
      });
      expect(result.isError).toBe(true);
      expect(result.content).toEqual([{ type: "text", text: "Unauthorized" }]);
    } finally {
      await closeConnection(noGrant);
    }
  });

  it("previews and commits an authorized change through the client protocol", async () => {
    const calls: string[] = [];
    let commitCount = 0;
    const service: NetworkMcpCommandService = {
      preview: async (_input, context) => {
        calls.push(`preview:${context.principal.subject}:${context.requestId}`);
        return previewOutput;
      },
      commit: async (_input, context) => {
        commitCount += 1;
        calls.push(`commit:${context.principal.subject}:${context.requestId}`);
        return commitCount === 1
          ? commitOutput
          : { ...commitOutput, status: "replayed" };
      },
    };
    const connection = await connect(
      makeDependencies({
        commandService: service,
        protectedResource,
        resolvePrincipal: async () => principal,
        grantResolver: { resolveGrant: async () => grant },
      }),
    );

    try {
      const preview = await connection.client.callTool({
        name: "network_preview_change",
        arguments: {
          command: previewOutput,
        },
      });
      expect(preview.isError).toBe(true);

      const previewResult = await connection.client.callTool({
        name: "network_preview_change",
        arguments: {
          command: {
            operation: "organization.publish",
            resource: organizationRef,
          },
          expectedRevision: previewOutput.baseRevision,
          idempotencyKey: "request:one",
        },
      });
      expect(previewResult.isError).not.toBe(true);
      expect(previewResult.structuredContent).toEqual(previewOutput);

      const commitResult = await connection.client.callTool({
        name: "network_commit_change",
        arguments: {
          command: {
            operation: "organization.publish",
            resource: organizationRef,
          },
          expectedRevision: 3,
          idempotencyKey: "request:one",
          previewId: previewOutput.previewId,
          previewDigest: previewOutput.previewDigest,
          confirmation: true,
        },
      });
      expect(commitResult.isError).not.toBe(true);
      expect(commitResult.structuredContent).toEqual(commitOutput);
      const replayedCommit = await connection.client.callTool({
        name: "network_commit_change",
        arguments: {
          command: {
            operation: "organization.publish",
            resource: organizationRef,
          },
          expectedRevision: 3,
          idempotencyKey: "request:one",
          previewId: previewOutput.previewId,
          previewDigest: previewOutput.previewDigest,
          confirmation: true,
        },
      });
      expect(replayedCommit.content).toEqual([
        {
          type: "text",
          text: "The idempotent commit request:one was already applied.",
        },
      ]);
      expect(calls).toHaveLength(3);
      expect(calls[0]).toMatch(/^preview:person:one:/u);
      expect(calls[1]).toMatch(/^commit:person:one:/u);
      expect(calls[2]).toMatch(/^commit:person:one:/u);
    } finally {
      await closeConnection(connection);
    }
  });
});
