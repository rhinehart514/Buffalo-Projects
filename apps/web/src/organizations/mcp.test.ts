import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import {
  organizationEventTimes,
  registerOrganizationMcpTools,
  type PublicOrganizationMcpReader,
} from "./mcp";

import {
  organizationRecordFixture,
  organizationSourceFixture,
} from "@/organizationRecord/testFixtures";

const event = (dateOrCadence: string, occurrenceDates: string[]) => ({
  recordType: "events.event" as const,
  recordId: "event:fixture",
  name: "Fixture night",
  href: "/events/fixture",
  occurrenceDates,
  dateOrCadence,
  venueLabel: null,
  sourceId: "source:fixture",
  sourceUrl: null,
  observedAt: "2026-12-01T12:00:00.000Z",
});

describe("organizationEventTimes", () => {
  it("starts at the stated Buffalo time, not midnight UTC", () => {
    expect(
      organizationEventTimes(
        event("2026-12-12 6:00 PM to 8:00 PM", ["2026-12-12"]),
        "2026-12-10",
      ),
    ).toEqual({
      startsAt: "2026-12-12T18:00:00-05:00",
      start: "2026-12-12T18:00:00-05:00",
      end: "2026-12-12T20:00:00-05:00",
    });
  });

  it("keeps a date-only event on its Buffalo day", () => {
    expect(
      organizationEventTimes(event("2026-12-12", ["2026-12-12"]), "2026-12-10"),
    ).toEqual({
      startsAt: "2026-12-12T00:00:00-05:00",
      start: "2026-12-12",
      end: null,
    });
  });

  it("uses the next occurrence, not the first one listed", () => {
    expect(
      organizationEventTimes(
        event("2026-12-01, 2026-12-15 7 PM", ["2026-12-01", "2026-12-15"]),
        "2026-12-10",
      ).start,
    ).toBe("2026-12-15T19:00:00-05:00");
  });
});

describe("an Organization with a lot to say", () => {
  it("stays in the public answers, shortened where an answer has less room", async () => {
    const description = `${"We build things in Buffalo. ".repeat(142)}End.`;
    expect(description.length).toBeGreaterThan(3900);
    const record = organizationRecordFixture({
      authoredDescription: description,
    });
    const server = new McpServer({ name: "org-test", version: "0.0.0" });
    registerOrganizationMcpTools(server, {
      organizationRepository: {
        get: async () => record,
        getBySlug: async () => record,
        list: async () => [record],
        listIdentityResolutions: async () => [],
        listSourceConnections: async () => [
          organizationSourceFixture({ sourceOwnerName: "Owner ".repeat(60) }),
        ],
      },
      readOrganizationPage: async () => ({
        offerings: [],
        openRoles: {
          asOf: null,
          historyStart: null,
          closedMedian: null,
          roles: Array.from({ length: 501 }, (_, index) => ({
            id: `role:${index}`,
            jobId: `job:${index}`,
            title: "Machinist",
            place: "Buffalo",
            href: `/jobs/${index}`,
            days: 3,
            floor: false,
            returns: 0,
            pay: null,
            applyHref: null,
            said: null,
          })),
        },
        pulse: { lines: [], checked: null, standsBehind: "Public listings" },
      }),
    });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "org-test-client", version: "1.0.0" });
    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport),
    ]);
    await client.listTools();

    const found = await client.callTool({
      name: "find_organizations",
      arguments: { query: "we build things", limit: 5 },
    });
    expect(found.isError).toBeFalsy();
    const card = z
      .object({
        results: z.array(z.object({ slug: z.string(), summary: z.string() })),
      })
      .parse(found.structuredContent).results[0]!;
    expect(card.slug).toBe(record.slug);
    expect(card.summary.length).toBeLessThanOrEqual(1000);
    expect(card.summary).toMatch(/^We build things in Buffalo\. .*…$/u);

    const read = await client.callTool({
      name: "get_organization",
      arguments: { idOrSlug: record.slug },
    });
    expect(read.isError).toBeFalsy();
    expect(read.structuredContent).toMatchObject({
      organization: { slug: record.slug, summary: description },
    });
    const { organization } = z
      .object({
        organization: z.object({
          openRoles: z.object({ roles: z.array(z.unknown()) }),
          pulse: z.object({ standsBehind: z.string() }),
        }),
      })
      .parse(read.structuredContent);
    expect(organization.openRoles.roles).toHaveLength(500);
    expect(organization.pulse.standsBehind).toBe("Public listings");
    await client.close();
  });
});

describe("get_organization with activity", () => {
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
    sources: [],
    freshness: {
      status: "current" as const,
      observedAt: "2026-09-01T00:00:00.000Z",
      explanation: "Current source-backed facts.",
    },
    placements: [],
    jobs: [],
    events: [],
  };

  async function connect() {
    const listOrganizationActivity = vi.fn<
      PublicOrganizationMcpReader["listOrganizationActivity"]
    >(async (input) => ({
      contractVersion: "2.0.0",
      organizationId: input.organizationId,
      jobs: [],
      events: [],
    }));
    const server = new McpServer({ name: "org-test", version: "0.0.0" });
    registerOrganizationMcpTools(server, {
      publicReader: {
        findOrganizations: async () => [],
        getOrganization: async () => organization,
        listOrganizationActivity,
      },
    });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "org-test-client", version: "1.0.0" });
    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport),
    ]);
    // Listing tools makes the client validate structuredContent against each outputSchema.
    const { tools } = await client.listTools();
    return { client, listOrganizationActivity, tools };
  }

  it("answers as before without activity, and no longer lists the old tool", async () => {
    const { client, listOrganizationActivity, tools } = await connect();
    expect(tools.map((tool) => tool.name)).not.toContain(
      "list_organization_activity",
    );
    const result = await client.callTool({
      name: "get_organization",
      arguments: { idOrSlug: "example" },
    });
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({
      contractVersion: "2.0.0",
      organization,
    });
    expect(listOrganizationActivity).not.toHaveBeenCalled();
    await client.close();
  });

  it("adds the activity list with activity true", async () => {
    const { client, listOrganizationActivity } = await connect();
    const result = await client.callTool({
      name: "get_organization",
      arguments: {
        idOrSlug: "example",
        activity: true,
        include: ["jobs"],
        limit: 5,
      },
    });
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({
      organization: { id: "organization:example" },
      activity: {
        contractVersion: "2.0.0",
        organizationId: "organization:example",
        jobs: [],
        events: [],
      },
    });
    expect(listOrganizationActivity).toHaveBeenCalledWith({
      organizationId: "organization:example",
      include: ["jobs"],
      limit: 5,
    });
    await client.close();
  });
});
