// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as apiKeyAuth from "@/lib/apiKeyAuth";
import * as statusService from "@/projectStatus/service";
import { stubBuildRouteAccess } from "@/test/buildRouteAccess";

const access = stubBuildRouteAccess();
const apiKey = vi.spyOn(apiKeyAuth, "verifyApiKey").mockResolvedValue(null);
const readProjectStatus = vi.fn();
const readTeamStatus = vi.fn();
vi.spyOn(statusService, "projectStatusService").mockResolvedValue({
  readProjectStatus,
  readTeamStatus,
});
const { GET } = await import("./route");
const { GET: GET_TEAM } = await import("../../status/route");

const url = "https://buffaloprojects.com/api/projects/bp/status";
const params = (projectId: string) => ({
  params: Promise.resolve({ projectId }),
});

beforeEach(() => {
  vi.clearAllMocks();
  readProjectStatus.mockImplementation(
    async (viewerId: string, projectId: string) =>
      projectId === "bp" && viewerId !== "stranger"
        ? { project: { id: "bp" }, viewer: { builderId: viewerId } }
        : null,
  );
  readTeamStatus.mockResolvedValue({ projects: [], omitted: 0 });
});
afterAll(() => vi.restoreAllMocks());

describe("/api/projects/[projectId]/status", () => {
  it("requires a session or an API key", async () => {
    access.subject.mockResolvedValueOnce(null);
    const response = await GET(new Request(url), params("bp"));
    expect(response.status).toBe(401);
    expect(readProjectStatus).not.toHaveBeenCalled();
  });

  it("returns status to a member signed in with a session", async () => {
    const response = await GET(new Request(url), params("bp"));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    await expect(response.json()).resolves.toEqual({
      status: { project: { id: "bp" }, viewer: { builderId: "builder-1" } },
    });
    expect(readProjectStatus).toHaveBeenCalledWith("builder-1", "bp");
  });

  it("accepts a bp_ API key for agents", async () => {
    access.subject.mockResolvedValueOnce(null);
    apiKey.mockResolvedValueOnce({ uid: "agent-owner", email: "a@b.org" });
    const response = await GET(
      new Request(url, { headers: { Authorization: "Bearer bp_x" } }),
      params("bp"),
    );
    expect(response.status).toBe(200);
    expect(readProjectStatus).toHaveBeenCalledWith("agent-owner", "bp");
  });

  it("answers 404 to someone who is not on the Project", async () => {
    access.subject.mockResolvedValueOnce({
      uid: "stranger",
      email: "s@example.org",
      emailVerified: true,
      isAdmin: false,
    });
    const response = await GET(new Request(url), params("bp"));
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Project not found",
    });
  });

  it("refuses a malformed Project id", async () => {
    const response = await GET(new Request(url), params("x".repeat(200)));
    expect(response.status).toBe(400);
    expect(readProjectStatus).not.toHaveBeenCalled();
  });
});

describe("/api/projects/status", () => {
  it("returns the caller's team status", async () => {
    const response = await GET_TEAM(
      new Request("https://buffaloprojects.com/api/projects/status"),
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      projects: [],
      omitted: 0,
    });
    expect(readTeamStatus).toHaveBeenCalledWith("builder-1");
  });

  it("requires a session or an API key", async () => {
    access.subject.mockResolvedValueOnce(null);
    const response = await GET_TEAM(
      new Request("https://buffaloprojects.com/api/projects/status"),
    );
    expect(response.status).toBe(401);
    expect(readTeamStatus).not.toHaveBeenCalled();
  });
});
