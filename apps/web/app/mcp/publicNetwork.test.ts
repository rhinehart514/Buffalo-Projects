// @vitest-environment node

import { describe, expect, it } from "vitest";

import type { PublicOrganizationMcpReader } from "@/organizations/mcp";
import type { OrganizationPublicRepository } from "@/organizations/capabilities";
import {
  ORGANIZATION_NOW,
  organizationRecordFixture,
  organizationSourceFixture,
} from "@/organizations/testFixtures";

import { createPublicMcpServer } from "./publicServer";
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
  contractVersion: "2.0.0" as const,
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
};

function reader(): PublicOrganizationMcpReader {
  return {
    findOrganizations: async () => [
      {
        contractVersion: "2.0.0",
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
      contractVersion: "2.0.0",
      organizationId: input.organizationId,
      jobs: [],
      events: [],
    }),
  };
}

async function post(body: JsonRpcRequest): Promise<Response> {
  return handlePublicMcpRequest(mcpRequest(body), {
    enforceRateLimit: async () => ({ allowed: true }),
    createServer: () => createPublicMcpServer({ publicReader: reader() }),
  });
}

describe("public network MCP composition", () => {
  it("advertises the public Organization reads without protected mutation tools", async () => {
    const response = await post({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/list",
    });
    const body = await response.json();
    const names = body.result.tools.map((tool: { name: string }) => tool.name);

    expect(response.status).toBe(200);
    expect(names).toEqual(
      expect.arrayContaining([
        "find_organizations",
        "find_what_matters",
        "get_organization",
        "list_organization_activity",
      ]),
    );
    expect(names.some((name: string) => name.startsWith("network_"))).toBe(
      false,
    );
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
        name: "get_organization",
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

  it("publishes only the Organization resource template", async () => {
    const response = await post({
      jsonrpc: "2.0",
      id: 6,
      method: "resources/templates/list",
    });
    const body = await response.json();

    expect(
      body.result.resourceTemplates.map(
        (template: { uriTemplate: string }) => template.uriTemplate,
      ),
    ).toEqual(["buffalo://organizations/{id}"]);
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
          name: "get_organization",
          arguments: { idOrSlug: organization.slug },
        },
      }),
      {
        enforceRateLimit: async () => ({ allowed: true }),
        createServer: () =>
          createPublicMcpServer({
            organizationRepository,
            readOrganizationPage: async () => ({
              offerings: [
                {
                  id: "off1",
                  kind: "volunteer",
                  title: "Mentor a team",
                  description: "Two evenings a month.",
                  audience: "Engineers",
                  action: "Volunteer",
                  url: "https://operator.example/mentor",
                  deadline: null,
                },
              ],
              openRoles: {
                organizationName: organization.displayName,
                organizationSlug: organization.slug,
                asOf: ORGANIZATION_NOW,
                historyStart: ORGANIZATION_NOW,
                closedMedian: { days: 21, postings: 4 },
                unreadDays: [],
                roles: [
                  {
                    id: "job:1",
                    key: "welder",
                    title: "Welder",
                    href: "/jobs/welder-1",
                    jobId: "welder-1",
                    place: "Buffalo, NY",
                    days: 12,
                    floor: false,
                    returns: 1,
                    pay: "$24/hour",
                    applyHref: "/go/jobs/welder-1",
                    said: "Operator said Dec 1: still hiring.",
                  },
                ],
              },
              pulse: {
                lines: [
                  {
                    key: "hiring",
                    lead: "Hiring for 1 role.",
                    detail: "",
                    href: "#organization-jobs",
                  },
                ],
                checked: {
                  tone: "fresh",
                  days: 0,
                  ago: "today",
                  date: "Dec 15",
                },
                standsBehind: "Built from public listings.",
              },
            }),
          }),
      },
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    // What the page shows beyond the projection: offerings, open roles, pulse.
    expect(body.result.structuredContent.organization).toMatchObject({
      offerings: [
        {
          kind: "volunteer",
          kindLabel: "Volunteering",
          title: "Mentor a team",
          detailsUrl: expect.stringMatching(
            /^https:\/\/buffaloprojects\.com\/api\/organizations\/.+\/offerings\/off1\/go$/u,
          ),
        },
      ],
      openRoles: {
        closedMedian: { days: 21, postings: 4 },
        roles: [
          {
            jobId: "welder-1",
            days: 12,
            returns: 1,
            pay: "$24/hour",
            detailsUrl: "https://buffaloprojects.com/jobs/welder-1",
            said: "Operator said Dec 1: still hiring.",
          },
        ],
      },
      pulse: {
        lines: [
          {
            key: "hiring",
            url: `https://buffaloprojects.com/organizations/${organization.slug}#organization-jobs`,
          },
        ],
        checkedAgo: "today",
      },
    });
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
});
