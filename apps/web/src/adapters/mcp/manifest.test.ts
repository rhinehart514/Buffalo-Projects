// @vitest-environment node

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { describePublicMcp } from "./manifest";
import { createPublicMcpServer } from "./publicServer";
import { PUBLIC_MCP_TOOLS } from "./serverCard";

import type { PublicOrganizationMcpReader } from "@/organizations/mcp";

function network() {
  return {
    findOrganizations: vi
      .fn<PublicOrganizationMcpReader["findOrganizations"]>()
      .mockResolvedValue([]),
    getOrganization: vi
      .fn<PublicOrganizationMcpReader["getOrganization"]>()
      .mockResolvedValue(null),
    listOrganizationActivity: vi
      .fn<PublicOrganizationMcpReader["listOrganizationActivity"]>()
      .mockImplementation(async (input) => ({
        contractVersion: "2.0.0",
        organizationId: input.organizationId,
        jobs: [],
        events: [],
      })),
  } satisfies PublicOrganizationMcpReader;
}
function factory(reader: PublicOrganizationMcpReader = network()) {
  return () => createPublicMcpServer({ publicReader: reader });
}

describe("actual public capability registration", () => {
  it("reflects the public tools without invoking private or public record readers", async () => {
    const reader = network();
    const manifest = await describePublicMcp(factory(reader));
    expect(manifest.tools.map((tool) => tool.name).sort()).toEqual(
      PUBLIC_MCP_TOOLS.filter((name) => name !== "report_job_issue").sort(),
    );
    expect(manifest.tools.map((tool) => tool.name)).toContain("search_jobs");
    expect(manifest.tools.map((tool) => tool.name)).toContain("search_events");
    expect(manifest.tools.map((tool) => tool.name)).not.toContain(
      "get_builder",
    );
    expect(manifest.tools.map((tool) => tool.name)).not.toContain(
      "get_project_ask",
    );
    expect(manifest.resources.map((resource) => resource.uri)).toContain(
      "buffalo://capabilities",
    );
    expect(manifest.canonicalWrites).toBe(false);
    expect(manifest.authenticationRequired).toBe(false);
    expect(reader.findOrganizations).not.toHaveBeenCalled();
    expect(reader.getOrganization).not.toHaveBeenCalled();
  });
  it("admits report_job_issue, which files a note and changes nothing", async () => {
    const manifest = await describePublicMcp(() =>
      createPublicMcpServer({
        publicReader: network(),
        jobs: {
          reports: {
            identifier: "ip:test",
            limit: async () => null,
            findJob: () => null,
            save: async () => undefined,
            salt: () => "salt",
            now: () => new Date(0),
          },
        },
      }),
    );
    expect(manifest.tools.map((tool) => tool.name).sort()).toEqual(
      [...PUBLIC_MCP_TOOLS].sort(),
    );
    expect(manifest.canonicalWrites).toBe(false);
  });
  it("produces the same content revision for the same registrations", async () => {
    expect((await describePublicMcp(factory())).revision).toBe(
      (await describePublicMcp(factory())).revision,
    );
  });
  it("rejects accidentally advertised mutation capabilities", async () => {
    const unsafe = () => {
      const server = new McpServer(
        { name: "unsafe-fixture", version: "1" },
        { capabilities: { resources: {} } },
      );
      server.registerTool(
        "unsafe_write",
        {
          inputSchema: z.object({}),
          annotations: { readOnlyHint: false, destructiveHint: true },
        },
        () => ({ content: [{ type: "text", text: "never called" }] }),
      );
      server.registerResource(
        "fixture",
        "buffalo://fixture",
        { mimeType: "application/json" },
        () => ({ contents: [] }),
      );
      return server;
    };
    await expect(describePublicMcp(unsafe)).rejects.toThrow("non-read");
  });
  it("serves the manifest through MCP and keeps reads on the public projection boundary", async () => {
    const reader = network();
    const server = factory(reader)();
    const client = new Client({ name: "fixture", version: "1" });
    const [serverTransport, clientTransport] =
      InMemoryTransport.createLinkedPair();
    try {
      await server.connect(serverTransport);
      await client.connect(clientTransport);
      const resource = await client.readResource({
        uri: "buffalo://capabilities",
      });
      const content = resource.contents[0];
      expect(content).toBeDefined();
      if (!content || !("text" in content)) {
        throw new Error("Manifest must be a text resource");
      }
      const manifest = z
        .object({ tools: z.array(z.object({ name: z.string() })) })
        .parse(JSON.parse(content.text));
      expect(manifest.tools).toHaveLength(PUBLIC_MCP_TOOLS.length - 1);
      const result = await client.callTool({
        name: "get_organization",
        arguments: { idOrSlug: "nobody-here" },
      });
      expect(result.structuredContent).toMatchObject({ organization: null });
      expect(reader.getOrganization).toHaveBeenCalledWith("nobody-here");
      // Writes and loose arguments are refused at the protocol.
      const loose = await client.callTool({
        name: "get_organization",
        arguments: { idOrSlug: "dan-reyes", propose: true },
      });
      expect(loose.isError).toBe(true);
    } finally {
      await client.close();
      await server.close();
    }
  });
});
