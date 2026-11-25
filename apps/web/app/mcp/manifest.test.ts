// @vitest-environment node

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { describePublicMcp } from "./manifest";
import { createPublicMcpServer } from "./publicServer";

import type { PublicBuildReader } from "@/building/publicMcp";
import type { PublicNetworkMcpReader } from "@/networkMcp/readerContract";

const network: PublicNetworkMcpReader = {
  findOrganizations: async () => [],
  getOrganization: async () => null,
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
    canonical: null,
    detailsUrl: null,
    correctionUrl: null,
  }),
};
function building(): PublicBuildReader {
  return {
    listAsks: vi.fn().mockResolvedValue({ asks: [], nextCursor: null }),
    getAsk: vi.fn().mockResolvedValue(null),
    listOutputs: vi.fn().mockResolvedValue({ outputs: [], nextCursor: null }),
    getOutput: vi.fn().mockResolvedValue(null),
    listExhibits: vi.fn().mockResolvedValue({ exhibits: [], nextCursor: null }),
    getExhibit: vi.fn().mockResolvedValue(null),
    listProjectCredits: vi.fn().mockResolvedValue([]),
    listBuilderCredits: vi
      .fn()
      .mockResolvedValue({ onProjects: [], asParty: [] }),
  };
}
function factory(reader = building()) {
  return () =>
    createPublicMcpServer({ publicReader: network, building: reader });
}

describe("actual public capability registration", () => {
  it("reflects twenty-five read tools without invoking private or public record readers", async () => {
    const reader = building();
    const manifest = await describePublicMcp(factory(reader));
    expect(manifest.tools).toHaveLength(25);
    expect(manifest.tools.map((tool) => tool.name)).toContain("search_jobs");
    expect(manifest.tools.map((tool) => tool.name)).toContain("search_events");
    expect(manifest.tools.map((tool) => tool.name)).toContain(
      "get_project_ask",
    );
    expect(manifest.resources.map((resource) => resource.uri)).toContain(
      "buffalo://capabilities",
    );
    expect(manifest.canonicalWrites).toBe(false);
    expect(manifest.authenticationRequired).toBe(false);
    expect(reader.listAsks).not.toHaveBeenCalled();
    expect(reader.listOutputs).not.toHaveBeenCalled();
    expect(reader.listExhibits).not.toHaveBeenCalled();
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
    const reader = building();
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
      expect(manifest.tools).toHaveLength(25);
      const result = await client.callTool({
        name: "get_project_ask",
        arguments: { id: "missing" },
      });
      expect(result.structuredContent).toEqual({ ask: null });
      expect(reader.getAsk).toHaveBeenCalledWith("missing");
      const asks = await client.callTool({
        name: "list_project_asks",
        arguments: { cursor: "next", query: "reviewer", status: "all" },
      });
      expect(asks.structuredContent).toEqual({ asks: [], nextCursor: null });
      expect(reader.listAsks).toHaveBeenCalledWith("next", "reviewer", "all");
      const credits = await client.callTool({
        name: "list_project_credits",
        arguments: { handle: "maya-chen", project: "mural-wall" },
      });
      expect(credits.structuredContent).toEqual({ credits: [] });
      expect(reader.listProjectCredits).toHaveBeenCalledWith(
        "maya-chen",
        "mural-wall",
      );
      const builder = await client.callTool({
        name: "list_builder_credits",
        arguments: { handle: "dan-reyes" },
      });
      expect(builder.structuredContent).toEqual({
        onProjects: [],
        asParty: [],
      });
      expect(reader.listBuilderCredits).toHaveBeenCalledWith("dan-reyes");
      // Writes and loose arguments are refused at the protocol.
      const loose = await client.callTool({
        name: "list_builder_credits",
        arguments: { handle: "dan-reyes", propose: true },
      });
      expect(loose.isError).toBe(true);
    } finally {
      await client.close();
      await server.close();
    }
  });
});
