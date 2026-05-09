import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  verifyAuth: vi.fn(),
}));

vi.mock("@/services/projectService", () => ({
  getProject: vi.fn(),
  updateProject: vi.fn(),
  deleteProject: vi.fn(),
}));

vi.mock("@/utils/logger", () => ({
  logger: {
    error: vi.fn(),
  },
}));

vi.mock("@/utils/slugGenerator", () => ({
  createSlug: vi.fn((value: string) =>
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, ""),
  ),
}));

import { PATCH } from "../route";
import { verifyAuth } from "@/lib/auth";
import { getProject, updateProject } from "@/services/projectService";

const mockUser = { uid: "builder-1", email: "builder@example.com" };
const context = { params: Promise.resolve({ projectId: "project-1" }) };

function makePatchRequest(body: Record<string, unknown>) {
  return new Request("http://localhost/api/builder/projects/project-1", {
    method: "PATCH",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

describe("PATCH /api/builder/projects/[projectId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getProject)
      .mockResolvedValueOnce({
        id: "project-1",
        builderId: "builder-1",
        title: "Launch Kit",
        privacy: "private",
      } as any)
      .mockResolvedValueOnce({
        id: "project-1",
        builderId: "builder-1",
        title: "Launch Kit",
        privacy: "link",
      } as any);
    vi.mocked(updateProject).mockResolvedValue(undefined);
  });

  it("updates project visibility and returns the updated project", async () => {
    const res = await PATCH(makePatchRequest({ privacy: "link" }), context);
    const data = (await res.json()) as {
      project?: { id: string; privacy: string };
    };

    expect(res.status).toBe(200);
    expect(updateProject).toHaveBeenCalledWith("builder-1", "project-1", {
      privacy: "link",
    });
    expect(data.project).toEqual(
      expect.objectContaining({ id: "project-1", privacy: "link" }),
    );
  });

  it("rejects invalid visibility values", async () => {
    const res = await PATCH(makePatchRequest({ privacy: "friends" }), context);
    const data = (await res.json()) as { error?: string };

    expect(res.status).toBe(400);
    expect(data.error).toBe(
      "privacy must be private, link, public, or encrypted",
    );
    expect(updateProject).not.toHaveBeenCalled();
  });

  it("normalizes slug updates before persisting", async () => {
    const res = await PATCH(
      makePatchRequest({ slug: " My Proof Project! " }),
      context,
    );

    expect(res.status).toBe(200);
    expect(updateProject).toHaveBeenCalledWith("builder-1", "project-1", {
      slug: "my-proof-project",
    });
  });
});
