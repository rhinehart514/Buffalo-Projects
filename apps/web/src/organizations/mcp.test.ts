import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it, vi } from "vitest";

import {
  organizationEventTimes,
  registerOrganizationMcpTools,
  type PublicOrganizationMcpReader,
} from "./mcp";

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
