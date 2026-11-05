// oxlint-disable anti-slop/no-module-mocking -- ownership tests isolate auth, project, and invitation boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  verifyBuilderSubject,
  resolveEditableProject,
  removeCoOwner,
  loggerError,
} = vi.hoisted(() => ({
  verifyBuilderSubject: vi.fn(),
  resolveEditableProject: vi.fn(),
  removeCoOwner: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock("@/lib/http/networkAuth", () => ({ verifyBuilderSubject }));
vi.mock("@/projects/repository", () => ({
  resolveEditableProject,
}));
vi.mock("@/services/projectInviteService", () => ({ removeCoOwner }));
vi.mock("@/utils/logger", () => ({ logger: { error: loggerError } }));

import { DELETE } from "../route";

const params = { params: Promise.resolve({ projectId: "project-1" }) };

function request(uid?: string): Request {
  const query = uid === undefined ? "" : `?uid=${encodeURIComponent(uid)}`;
  return new Request(
    `https://buffaloprojects.com/api/builder/projects/project-1/co-owners${query}`,
    { method: "DELETE" },
  );
}

describe("DELETE /api/builder/projects/[projectId]/co-owners", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyBuilderSubject.mockResolvedValue({
      uid: "owner-1",
      email: "owner@example.com",
    });
    resolveEditableProject.mockResolvedValue({
      storageOwnerId: "owner-1",
      isStorageOwner: true,
      project: { id: "project-1", title: "Shared project" },
    });
    removeCoOwner.mockResolvedValue(undefined);
  });

  it("requires authentication and a target uid", async () => {
    verifyBuilderSubject.mockResolvedValueOnce(null);
    const unauthorized = await DELETE(request("co-1"), params);
    expect(unauthorized.status).toBe(401);
    expect(unauthorized.headers.get("cache-control")).toBe("private, no-store");
    expect(resolveEditableProject).not.toHaveBeenCalled();

    const missingUid = await DELETE(request(), params);
    expect(missingUid.status).toBe(400);
    expect(resolveEditableProject).not.toHaveBeenCalled();
  });

  it("does not reveal or mutate an unknown project", async () => {
    resolveEditableProject.mockResolvedValueOnce(null);
    const response = await DELETE(request("co-1"), params);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Project not found" });
    expect(removeCoOwner).not.toHaveBeenCalled();
  });

  it("protects the storage owner from leaving and restricts co-owner removals", async () => {
    const ownerLeaving = await DELETE(request("owner-1"), params);
    expect(ownerLeaving.status).toBe(400);
    expect(removeCoOwner).not.toHaveBeenCalled();

    resolveEditableProject.mockResolvedValueOnce({
      storageOwnerId: "owner-1",
      isStorageOwner: false,
      project: { id: "project-1" },
    });
    verifyBuilderSubject.mockResolvedValueOnce({ uid: "co-1" });
    const coOwnerRemovingAnother = await DELETE(request("co-2"), params);
    expect(coOwnerRemovingAnother.status).toBe(403);
    expect(removeCoOwner).not.toHaveBeenCalled();
  });

  it("lets a co-owner leave and lets the storage owner remove another co-owner", async () => {
    resolveEditableProject.mockResolvedValueOnce({
      storageOwnerId: "owner-1",
      isStorageOwner: false,
      project: { id: "project-1" },
    });
    verifyBuilderSubject.mockResolvedValueOnce({ uid: "co-1" });
    const leaving = await DELETE(request("co-1"), params);
    expect(leaving.status).toBe(200);
    expect(await leaving.json()).toEqual({ success: true });
    expect(leaving.headers.get("cache-control")).toBe("private, no-store");
    expect(removeCoOwner).toHaveBeenCalledWith(
      "owner-1",
      "project-1",
      "co-1",
      "co-1",
    );

    const removed = await DELETE(request("co-2"), params);
    expect(removed.status).toBe(200);
    expect(removeCoOwner).toHaveBeenLastCalledWith(
      "owner-1",
      "project-1",
      "owner-1",
      "co-2",
    );
  });

  it("returns a safe response when membership persistence fails", async () => {
    removeCoOwner.mockRejectedValueOnce(new Error("database internals"));
    const response = await DELETE(request("co-2"), params);

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toEqual({ error: "Failed to remove co-owner" });
    expect(JSON.stringify(body)).not.toContain("database");
    expect(loggerError).toHaveBeenCalled();
  });
});
