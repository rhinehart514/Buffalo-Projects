// @vitest-environment node

import { describe, expect, it } from "vitest";

import type { PublicNetworkMcpReader } from "@/networkMcp/readerContract";
import type { OrganizationPublicRepository } from "@/organizations/capabilities";
import {
  ORGANIZATION_NOW,
  organizationRecordFixture,
  organizationSourceFixture,
} from "@/organizations/testFixtures";

import { createPublicNetworkMcpServer } from "@/networkMcp/publicServer";
import { handlePublicMcpRequest } from "./handler";

type JsonRpcRequest = {
  jsonrpc: "2.0";
  id: number;
  method: string;
  params?: Record<string, unknown>;
};

function mcpRequest(body: JsonRpcRequest): Request {
  return new Request("https://buffaloprojects.com/mcp", {
    method: "POST",
    headers: {
      Accept: "application/json, text/event-stream",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

const organization = {
  contractVersion: "1.0.0" as const,
  kind: "organization" as const,
  id: "organization:example",
  slug: "example",
  name: "Example Organization",
  summary: "A source-backed organization.",
  canonicalUrl: "https://example.org",
  participationUrl: null,
  detailsUrl: "https://buffaloprojects.com/organizations/example",
  correctionUrl: null,
  sources: [
    {
      id: "source:example",
      name: "Example source",
      url: "https://example.org",
      correctionUrl: null,
      observedAt: "2026-09-01T00:00:00.000Z",
      freshness: "current" as const,
    },
  ],
  freshness: {
    status: "current" as const,
    observedAt: "2026-09-01T00:00:00.000Z",
    explanation: "Current source-backed facts.",
  },
  placements: [],
  jobs: [],
  events: [],
  spaces: [],
  cohorts: [],
};

function reader(): PublicNetworkMcpReader {
  return {
    findOrganizations: async () => [
      {
        contractVersion: "1.0.0",
        kind: "organization",
        id: organization.id,
        slug: organization.slug,
        name: organization.name,
        summary: organization.summary,
        canonicalUrl: organization.canonicalUrl,
        detailsUrl: organization.detailsUrl,
        correctionUrl: organization.correctionUrl,
        sourceCount: 1,
        freshness: organization.freshness,
      },
    ],
    getOrganization: async () => organization,
    listOrganizationActivity: async (input) => ({
      contractVersion: "1.0.0",
      organizationId: input.organizationId,
      jobs: [],
      events: [],
      spaces: [],
      cohorts: [],
    }),
    getSpace: async () => null,
    listPublicCohorts: async () => [],
    getPublicCohort: async () => null,
    resolveCanonicalIdentity: async () => ({
      canonical: {
        kind: "organization",
        id: organization.id,
      },
      detailsUrl: organization.detailsUrl,
      correctionUrl: null,
    }),
  };
}

async function post(body: JsonRpcRequest): Promise<Response> {
  return handlePublicMcpRequest(mcpRequest(body), {
    enforceRateLimit: async () => ({ allowed: true }),
    createServer: () =>
      createPublicNetworkMcpServer({ publicReader: reader() }),
  });
}

describe("public network MCP composition", () => {
  it("advertises public network reads without protected mutation tools", async () => {
    const response = await post({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/list",
    });
    const body = await response.json();
    const names = body.result.tools.map((tool: { name: string }) => tool.name);

    expect(response.status).toBe(200);
    expect(names).toContain("find_what_matters");
    expect(names).toContain("network_get_organization");
    expect(names).toContain("network_get_space");
    expect(names).toContain("network_get_public_cohort");
    expect(names).not.toContain("network_preview_change");
    expect(names).not.toContain("network_commit_change");
    expect(
      body.result.tools.every(
        (tool: { annotations?: { destructiveHint?: boolean } }) =>
          tool.annotations?.destructiveHint === false,
      ),
    ).toBe(true);
  });

  it("returns a strict source-attributed Organization projection", async () => {
    const response = await post({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: {
        name: "network_get_organization",
        arguments: { idOrSlug: "example" },
      },
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.result.structuredContent.organization).toEqual(organization);
    expect(JSON.stringify(body)).not.toMatch(/uid|token|grant|invitation/i);
  });

  it("supports public Organization resources without exposing private children", async () => {
    const response = await post({
      jsonrpc: "2.0",
      id: 3,
      method: "resources/read",
      params: { uri: "buffalo://organizations/organization%3Aexample" },
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.result.contents[0].mimeType).toBe("application/json");
    expect(body.result.contents[0].text).toContain("Example Organization");
    expect(body.result.contents[0].text).not.toMatch(
      /uid|token|grant|invitation/i,
    );
  });

  it("completes Organization identifiers from published records", async () => {
    const response = await post({
      jsonrpc: "2.0",
      id: 4,
      method: "completion/complete",
      params: {
        ref: { type: "ref/resource", uri: "buffalo://organizations/{id}" },
        argument: { name: "id", value: "Exam" },
      },
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.result.completion.values).toEqual(["example"]);
  });

  it("returns no completions before anything is typed", async () => {
    const response = await post({
      jsonrpc: "2.0",
      id: 5,
      method: "completion/complete",
      params: {
        ref: { type: "ref/resource", uri: "buffalo://organizations/{id}" },
        argument: { name: "id", value: "  " },
      },
    });
    const body = await response.json();

    expect(body.result.completion.values).toEqual([]);
  });

  it("hydrates steward-authored Organization information in public MCP reads", async () => {
    const organization = organizationRecordFixture({
      authoredDescription: "The operator-maintained description.",
      canonicalWebsite: "https://operator.example",
    });
    const source = organizationSourceFixture({
      organizationId: organization.id,
      sourceId: "source:operator",
      sourceOwnerName: "Operator source",
      canonicalUrl: "https://operator.example/source",
    });
    const organizationRepository: OrganizationPublicRepository = {
      get: async () => organization,
      getBySlug: async () => organization,
      list: async () => [organization],
      listIdentityResolutions: async () => [],
      listSourceConnections: async () => [source],
    };
    const response = await handlePublicMcpRequest(
      mcpRequest({
        jsonrpc: "2.0",
        id: 5,
        method: "tools/call",
        params: {
          name: "network_get_organization",
          arguments: { idOrSlug: organization.slug },
        },
      }),
      {
        enforceRateLimit: async () => ({ allowed: true }),
        createServer: () =>
          createPublicNetworkMcpServer({ organizationRepository }),
      },
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.result.structuredContent.organization).toMatchObject({
      name: organization.displayName,
      summary: "The operator-maintained description.",
      canonicalUrl: "https://operator.example/",
      sources: [
        expect.objectContaining({
          id: "source:operator",
          name: "Operator source",
          url: "https://operator.example/source",
          observedAt: ORGANIZATION_NOW,
        }),
      ],
    });
    expect(JSON.stringify(body)).not.toMatch(/uid|token|grant|invitation/i);
  });

  it("reads a published persisted Space through the public policy resolver", async () => {
    const now = "2026-09-02T00:00:00.000Z";
    const operator = {
      kind: "organization" as const,
      id: "organization:operator",
      label: "Operator",
    };
    const space = {
      schemaVersion: 1,
      id: "space:persisted",
      slug: "persisted",
      displayName: "Persisted Space",
      placeId: "place:persisted",
      lifecycle: "active",
      operatorOrganizationIds: [operator.id],
      authoredDescription: "Operator-authored facts.",
      canonicalWebsite: null,
      publicAccessSummary: "Ask the operator.",
      publicCapabilities: [],
      publicAvailability: null,
      cohortRequests: "open",
      allowedEmbedOrigins: [],
      createdAt: now,
      updatedAt: now,
      revision: 2,
      operatorAcceptances: [
        { organizationId: operator.id, acceptedBy: operator, acceptedAt: now },
      ],
      fieldAttributions: [
        { field: "displayName", author: operator, effectiveAt: now },
        { field: "authoredDescription", author: operator, effectiveAt: now },
        { field: "publicAccessSummary", author: operator, effectiveAt: now },
      ],
    } as const;
    const response = await handlePublicMcpRequest(
      mcpRequest({
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: {
          name: "network_get_space",
          arguments: { idOrSlug: space.slug },
        },
      }),
      {
        enforceRateLimit: async () => ({ allowed: true }),
        createServer: () =>
          createPublicNetworkMcpServer({
            publicSpaceDependencies: {
              repository: {
                get: async () => space,
                getBySlug: async () => space,
                list: async () => [space],
                listGrants: async () => [
                  {
                    schemaVersion: 1,
                    id: "grant:manager",
                    spaceId: space.id,
                    subjectId: "person:manager",
                    subjectKind: "person",
                    role: "manager",
                    status: "active",
                    issuedBy: operator,
                    createdAt: now,
                    updatedAt: now,
                    expiresAt: null,
                  },
                ],
              },
              resolvePlace: async () => ({
                id: space.placeId,
                label: "Persisted Place",
              }),
              resolveOrganization: async () => ({
                id: operator.id,
                name: operator.label,
              }),
            },
          }),
      },
    );
    const body = await response.json();

    expect(body.result.structuredContent.space).toMatchObject({
      id: space.id,
      slug: space.slug,
      name: space.displayName,
      status: "active",
    });
  });
});
