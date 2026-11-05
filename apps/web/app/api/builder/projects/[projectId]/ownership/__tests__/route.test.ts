// oxlint-disable anti-slop/no-module-mocking -- ownership tests isolate auth and project persistence boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  verifyBuilderSubject,
  verifyApiKey,
  resolveEditableProject,
  getProject,
  setOwnerProjectSettings,
  loggerError,
} = vi.hoisted(() => ({
  verifyBuilderSubject: vi.fn(),
  verifyApiKey: vi.fn(),
  resolveEditableProject: vi.fn(),
  getProject: vi.fn(),
  setOwnerProjectSettings: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock("@/lib/http/networkAuth", () => ({ verifyBuilderSubject }));
vi.mock("@/lib/http/apiKeyAuth", () => ({ verifyApiKey }));
vi.mock("@/projects/repository", () => ({
  resolveEditableProject,
  getProject,
}));
vi.mock("@/services/projectService", () => ({
  setOwnerProjectSettings,
}));
vi.mock("@/utils/logger", () => ({ logger: { error: loggerError } }));

import { PATCH } from "../route";

const params = { params: Promise.resolve({ projectId: "project-1" }) };

type OwnershipBody = {
  contribution?: string | number | null;
  hidden?: boolean | string | null;
};

function requestRaw(body: string): Request {
  return new Request(
    "https://buffaloprojects.com/api/builder/projects/project-1/ownership",
    {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body,
    },
  );
}

function request(body: OwnershipBody): Request {
  return requestRaw(JSON.stringify(body));
}

function project(overrides: Record<string, unknown> = {}) {
  return {
    id: "project-1",
    builderId: "owner-1",
    title: "Shared project",
    description: "Private owner context",
    privacy: "link",
    createdAt: new Date("2026-08-01T00:00:00.000Z"),
    lastActiveAt: new Date("2026-08-02T00:00:00.000Z"),
    shareToken: "server-only-share-token",
    serverOnlySentinel: "must-not-leak",
    ...overrides,
  };
}

describe("PATCH /api/builder/projects/[projectId]/ownership", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyBuilderSubject.mockResolvedValue({
      uid: "co-1",
      email: "co@example.com",
    });
    verifyApiKey.mockResolvedValue(null);
    resolveEditableProject.mockResolvedValue({
      storageOwnerId: "owner-1",
      isStorageOwner: false,
      project: project(),
    });
    setOwnerProjectSettings.mockResolvedValue(undefined);
    getProject.mockResolvedValue(project({ ownerPageHidden: ["co-1"] }));
  });

  it("rejects callers without a user or API-key identity", async () => {
    verifyBuilderSubject.mockResolvedValueOnce(null);
    verifyApiKey.mockResolvedValueOnce(null);
    const response = await PATCH(request({ hidden: true }), params);

    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(resolveEditableProject).not.toHaveBeenCalled();
  });

  it("accepts an API-key identity and writes only that owner's settings", async () => {
    verifyBuilderSubject.mockResolvedValueOnce(null);
    verifyApiKey.mockResolvedValueOnce({ uid: "co-1" });
    const response = await PATCH(
      request({ contribution: "Design", hidden: true }),
      params,
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    const body = await response.json();
    expect(body).toEqual({
      project: expect.objectContaining({ id: "project-1" }),
    });
    expect(body.project).not.toHaveProperty("shareToken");
    expect(body.project).not.toHaveProperty("serverOnlySentinel");
    expect(setOwnerProjectSettings).toHaveBeenCalledWith(
      "owner-1",
      "project-1",
      "co-1",
      { contribution: "Design", hidden: true },
    );
    expect(getProject).toHaveBeenCalledWith("owner-1", "project-1");
  });

  it("validates malformed JSON, null bodies, and field types before persistence", async () => {
    expect((await PATCH(requestRaw("not-json"), params)).status).toBe(400);
    expect((await PATCH(requestRaw("null"), params)).status).toBe(400);
    expect((await PATCH(request({ contribution: 42 }), params)).status).toBe(
      400,
    );
    expect((await PATCH(request({ hidden: "yes" }), params)).status).toBe(400);
    expect(setOwnerProjectSettings).not.toHaveBeenCalled();
  });

  it("returns an owner a projected Project for an empty update", async () => {
    verifyBuilderSubject.mockResolvedValueOnce({
      uid: "owner-1",
      email: "owner@example.com",
    });
    resolveEditableProject.mockResolvedValueOnce({
      storageOwnerId: "owner-1",
      isStorageOwner: true,
      project: project(),
    });
    const response = await PATCH(request({}), params);

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.project).toEqual(
      expect.objectContaining({ id: "project-1", title: "Shared project" }),
    );
    expect(body.project).not.toHaveProperty("shareToken");
    expect(body.project).not.toHaveProperty("serverOnlySentinel");
    expect(setOwnerProjectSettings).not.toHaveBeenCalled();
    expect(getProject).not.toHaveBeenCalled();
  });

  it("does not reveal an inaccessible project and maps persistence failures safely", async () => {
    resolveEditableProject.mockResolvedValueOnce(null);
    const missing = await PATCH(request({ hidden: true }), params);
    expect(missing.status).toBe(404);

    resolveEditableProject.mockResolvedValueOnce({
      storageOwnerId: "owner-1",
      isStorageOwner: true,
      project: project(),
    });
    setOwnerProjectSettings.mockRejectedValueOnce(
      new Error("database internals"),
    );
    const failed = await PATCH(request({ hidden: false }), params);
    expect(failed.status).toBe(500);
    expect(await failed.json()).toEqual({
      error: "Failed to update co-ownership settings",
    });
    expect(loggerError).toHaveBeenCalled();
  });

  it("returns a safe error when reading the updated project fails", async () => {
    getProject.mockRejectedValueOnce(new Error("database internals"));
    const response = await PATCH(request({ contribution: "Research" }), params);

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toEqual({ error: "Failed to update co-ownership settings" });
    expect(JSON.stringify(body)).not.toContain("database");
  });
});
