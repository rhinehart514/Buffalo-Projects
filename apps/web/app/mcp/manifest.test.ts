// @vitest-environment node

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { describePublicMcp } from "./manifest";
import { createPublicMcpServer } from "./publicServer";

import type { PublicNetworkMcpReader } from "@/networkMcp/readerContract";
import type { PublicBuilderReader } from "@/projectRecord/builderMcp";

const network: PublicNetworkMcpReader = {
  findOrganizations: async () => [],
  getOrganization: async () => null,
  listOrganizationActivity: async (input) => ({
    contractVersion: "2.0.0",
    organizationId: input.organizationId,
    jobs: [],
    events: [],
  }),
};
function builders() {
  return {
    directory: vi.fn<PublicBuilderReader["directory"]>().mockResolvedValue([]),
    builder: vi.fn<PublicBuilderReader["builder"]>().mockResolvedValue(null),
    project: vi.fn<PublicBuilderReader["project"]>().mockResolvedValue(null),
  };
}
function factory(reader: PublicBuilderReader = builders()) {
  return () =>
    createPublicMcpServer({ publicReader: network, builders: reader });
}

describe("actual public capability registration", () => {
  it("reflects twenty-three read tools without invoking private or public record readers", async () => {
    const reader = builders();
    const manifest = await describePublicMcp(factory(reader));
    expect(manifest.tools).toHaveLength(23);
    expect(manifest.tools.map((tool) => tool.name)).toContain("search_jobs");
    expect(manifest.tools.map((tool) => tool.name)).toContain("search_events");
    expect(manifest.tools.map((tool) => tool.name)).toContain("get_builder");
    expect(manifest.tools.map((tool) => tool.name)).not.toContain(
      "get_project_ask",
    );
    expect(manifest.resources.map((resource) => resource.uri)).toContain(
      "buffalo://capabilities",
    );
    expect(manifest.canonicalWrites).toBe(false);
    expect(manifest.authenticationRequired).toBe(false);
    expect(reader.directory).not.toHaveBeenCalled();
    expect(reader.builder).not.toHaveBeenCalled();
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
    const reader = builders();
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
      expect(manifest.tools).toHaveLength(23);
      const result = await client.callTool({
        name: "get_builder",
        arguments: { handle: "maya-chen" },
      });
      expect(result.structuredContent).toMatchObject({ builder: null });
      expect(reader.builder).toHaveBeenCalledWith("maya-chen");
      const project = await client.callTool({
        name: "get_project",
        arguments: { handle: "maya-chen", project: "mural-wall" },
      });
      expect(project.structuredContent).toMatchObject({ project: null });
      expect(reader.project).toHaveBeenCalledWith("maya-chen", "mural-wall");
      const listed = await client.callTool({
        name: "list_projects",
        arguments: {},
      });
      expect(listed.structuredContent).toEqual({
        projects: [],
        total: 0,
        nextOffset: null,
      });
      // Writes and loose arguments are refused at the protocol.
      const loose = await client.callTool({
        name: "get_builder",
        arguments: { handle: "dan-reyes", propose: true },
      });
      expect(loose.isError).toBe(true);
    } finally {
      await client.close();
      await server.close();
    }
  });
});
