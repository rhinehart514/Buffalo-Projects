import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it, vi } from "vitest";

import { profileCardResourceUri } from "./constants.js";
import { createBuffaloMcpServer } from "./server.js";

async function listedTools(localTools: boolean) {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const server = createBuffaloMcpServer({ localTools });
  const client = new Client({ name: "tool-contract-test", version: "0.0.0" });
  try {
    await Promise.all([
      server.connect(serverTransport),
      client.connect(clientTransport),
    ]);
    return (await client.listTools()).tools;
  } finally {
    await Promise.all([client.close(), server.close()]);
  }
}

describe("MCP tools/list contract", () => {
  it("publishes the expected local tools with descriptions and schemas", async () => {
    const tools = await listedTools(true);
    expect(tools.map((tool) => tool.name)).toEqual([
      "buffalo.auth_status",
      "buffalo.draft_project",
      "buffalo.suggest_evidence",
      "buffalo.preview_work_entry",
      "buffalo.log_work",
      "buffalo.list_work",
      "buffalo.request_vouch",
      "buffalo.list_projects",
      "buffalo.get_project",
      "buffalo.scan_repo",
      "buffalo.find_projects",
      "buffalo.preview_project_writes",
      "buffalo.refresh_projects",
      "buffalo.build_resume_brief",
      "buffalo.build_evidence_graph",
      "buffalo.ignore_projects",
      "buffalo.add_projects",
      "buffalo.update_project",
      "buffalo.project_brief",
      "buffalo.project_status",
      "buffalo.projects_status",
      "buffalo.project_model_read",
      "buffalo.project_model_change",
      "buffalo.project_focus",
      "buffalo.agent_task_list",
      "buffalo.agent_task_request",
      "buffalo.agent_task_decide",
      "buffalo.get_work_summary",
    ]);
    for (const tool of tools) {
      expect(tool.description?.length).toBeGreaterThan(0);
      expect(tool.inputSchema.type).toBe("object");
    }
    expect(tools.find((tool) => tool.name === "buffalo.log_work")?.inputSchema).toMatchObject({
      required: expect.arrayContaining(["title"]),
    });
    expect(tools.find((tool) => tool.name === "buffalo.log_work")?.annotations).toMatchObject({ readOnlyHint: false });
    expect(tools.find((tool) => tool.name === "buffalo.list_work")?.annotations).toMatchObject({ readOnlyHint: true });
    expect(tools.find((tool) => tool.name === "buffalo.project_brief")?.annotations).toMatchObject({ readOnlyHint: true });
    expect(tools.find((tool) => tool.name === "buffalo.project_model_change")?.annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: false,
    });
    for (const name of ["buffalo.project_status", "buffalo.projects_status"]) {
      expect(tools.find((tool) => tool.name === name)?.annotations).toMatchObject({ readOnlyHint: true });
    }
    for (const name of [
      "buffalo.project_status",
      "buffalo.projects_status",
      "buffalo.project_brief",
      "buffalo.project_model_read",
      "buffalo.project_model_change",
      "buffalo.project_focus",
      "buffalo.agent_task_list",
      "buffalo.agent_task_request",
      "buffalo.agent_task_decide",
    ]) {
      expect(tools.find((tool) => tool.name === name)?.description).toContain("require the Project owner");
    }
    expect(tools.find((tool) => tool.name === "buffalo.get_work_summary")?._meta).toMatchObject({
      ui: { resourceUri: profileCardResourceUri },
    });
  });

  it("excludes host filesystem tools from the HTTP-mode server", async () => {
    const tools = await listedTools(false);
    const names = tools.map((tool) => tool.name);
    expect(names).not.toContain("buffalo.scan_repo");
    expect(names).not.toContain("buffalo.find_projects");
    expect(names).not.toContain("buffalo.refresh_projects");
    expect(names).not.toContain("buffalo.build_resume_brief");
    expect(names).not.toContain("buffalo.build_evidence_graph");
    expect(names).toContain("buffalo.get_work_summary");
    expect(names).toContain("buffalo.log_work");
    expect(names).toContain("buffalo.project_model_change");
    expect(names).toContain("buffalo.project_status");
    expect(names).toContain("buffalo.projects_status");
  });
});

describe("Project status tool results", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("returns readable text first plus the status as structured content", async () => {
    vi.stubEnv("BUFFALO_TOKEN", "bp_test");
    vi.stubEnv("BUFFALO_BASE_URL", "https://buffalo.test");
    const status = {
      project: { id: "p-1", ownerId: "jacob", title: "Buffalo", href: "/app/p-1" },
      viewer: { builderId: "noah", role: "collaborator", canEditModel: false },
      modelEnabled: false,
      modelRevision: null,
      shipped: [],
      inProgress: [],
      blocked: [],
      waitingOn: [],
      members: [{ builderId: "jacob", name: "Jacob", role: "owner" }],
      needsViewer: 0,
      assignedToViewer: 0,
      lastActivityAt: null,
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request) => {
        expect(new URL(String(input)).pathname).toBe("/api/projects/p-1/status");
        return Response.json({ status });
      }),
    );
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const server = createBuffaloMcpServer({ localTools: false });
    const client = new Client({ name: "status-test", version: "0.0.0" });
    try {
      await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
      const result = await client.callTool({
        name: "buffalo.project_status",
        arguments: { projectId: "p-1" },
      });
      expect(result.isError).toBeFalsy();
      expect(result.structuredContent).toMatchObject({ project: { id: "p-1" } });
      expect(result.content).toEqual([
        expect.objectContaining({
          type: "text",
          text: expect.stringContaining("Buffalo (p-1; you are collaborator)"),
        }),
        expect.objectContaining({ type: "text" }),
      ]);
    } finally {
      await Promise.all([client.close(), server.close()]);
    }
  });
});
