import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/http/networkAuth", () => ({
  verifyBuilderSubject: vi.fn(),
}));

vi.mock("@/lib/http/apiKeyAuth", () => ({
  verifyApiKey: vi.fn(),
}));

vi.mock("@/projects/repository", () => ({
  getProject: vi.fn(),
  resolveEditableProject: vi.fn(),
  resolveReadableProject: vi.fn(),
}));
vi.mock("@/services/projectService", () => ({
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

import { ProjectLifecycleConflictError } from "@/projects/errors";
import { DELETE, GET, PATCH } from "../route";
import { verifyApiKey } from "@/lib/http/apiKeyAuth";
import { verifyBuilderSubject } from "@/lib/http/networkAuth";
import {
  getProject,
  resolveEditableProject,
  resolveReadableProject,
} from "@/projects/repository";
import { deleteProject, updateProject } from "@/services/projectService";

const projectDates = {
  createdAt: new Date("2026-08-25T00:00:00.000Z"),
  lastActiveAt: new Date("2026-08-25T00:00:00.000Z"),
};

function projectFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: "project-1",
    builderId: "builder-1",
    title: "Launch Kit",
    description: "",
    privacy: "private",
    order: 0,
    ...projectDates,
    ...overrides,
  };
}

// Every equal owner resolves to an editable project whose writes land on the
// storage-home builder. These routes now authorize via resolveEditableProject.
function mockResolvedOwner() {
  const resolution = {
    project: projectFixture(),
    storageOwnerId: "builder-1",
    isStorageOwner: true,
  };
  vi.mocked(resolveEditableProject).mockResolvedValue(resolution as any);
  vi.mocked(resolveReadableProject).mockResolvedValue({
    ...resolution,
    access: "owner",
  } as any);
}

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
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    mockResolvedOwner();
    // The post-update re-read returns the updated project.
    vi.mocked(getProject).mockResolvedValue(
      projectFixture({ privacy: "link" }) as any,
    );
    vi.mocked(updateProject).mockResolvedValue(undefined);
  });

  it("updates project visibility and returns the updated project", async () => {
    vi.mocked(getProject).mockResolvedValue(
      projectFixture({
        privacy: "link",
        shareToken: "one-time-owner-token",
      }) as any,
    );
    const res = await PATCH(makePatchRequest({ privacy: "link" }), context);
    const data = (await res.json()) as {
      project?: { id: string; privacy: string };
      shareToken?: string;
    };

    expect(res.status).toBe(200);
    expect(updateProject).toHaveBeenCalledWith(
      "builder-1",
      "project-1",
      "builder-1",
      { privacy: "link" },
    );
    expect(data.project).toEqual(
      expect.objectContaining({ id: "project-1", privacy: "link" }),
    );
    expect(data.project).not.toHaveProperty("shareToken");
    expect(data.shareToken).toBe("one-time-owner-token");
  });

  it("does not reveal a stored link credential on ordinary owner reads", async () => {
    vi.mocked(getProject).mockResolvedValue(
      projectFixture({
        privacy: "link",
        shareToken: "server-only-token",
      }) as any,
    );

    const res = await PATCH(makePatchRequest({ title: "Renamed" }), context);
    const data = (await res.json()) as Record<string, unknown>;

    expect(res.status).toBe(200);
    expect(data).not.toHaveProperty("shareToken");
    expect(data["project"]).not.toHaveProperty("shareToken");
  });

  it("rejects invalid visibility values", async () => {
    const res = await PATCH(makePatchRequest({ privacy: "friends" }), context);
    const data = (await res.json()) as { error?: string };

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid project update");
    expect(updateProject).not.toHaveBeenCalled();
  });

  it.each([
    { stage: "funded" },
    { category: "platform" },
    { openRoles: ["administrator"] },
    { projectUrl: "javascript:alert(1)" },
    { applicationAssets: { resumeBullet: "Retired" } },
    { evidenceBindings: { instagramHandle: "retired" } },
    { ignoredField: "not persisted" },
  ])("rejects invalid or unknown fields before persistence", async (body) => {
    const res = await PATCH(makePatchRequest(body), context);
    const data = (await res.json()) as { error?: string; issues?: unknown[] };

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid project update");
    expect(data.issues).not.toHaveLength(0);
    expect(updateProject).not.toHaveBeenCalled();
  });

  it("normalizes slug updates before persisting", async () => {
    const res = await PATCH(
      makePatchRequest({ slug: " My Proof Project! " }),
      context,
    );

    expect(res.status).toBe(200);
    expect(updateProject).toHaveBeenCalledWith(
      "builder-1",
      "project-1",
      "builder-1",
      { slug: "my-proof-project" },
    );
  });

  it("updates bounded canonical open roles", async () => {
    const res = await PATCH(
      makePatchRequest({ openRoles: ["designer", "developer"] }),
      context,
    );

    expect(res.status).toBe(200);
    expect(updateProject).toHaveBeenCalledWith(
      "builder-1",
      "project-1",
      "builder-1",
      { openRoles: ["designer", "developer"] },
    );
  });

  it("attaches inspectable source URLs to the project page", async () => {
    const res = await PATCH(
      makePatchRequest({
        projectUrl: " https://demo.example.com ",
        githubRepoUrl: " https://github.com/builder/launch-kit ",
      }),
      context,
    );

    expect(res.status).toBe(200);
    expect(updateProject).toHaveBeenCalledWith(
      "builder-1",
      "project-1",
      "builder-1",
      {
        projectUrl: "https://demo.example.com",
        githubRepoUrl: "https://github.com/builder/launch-kit",
      },
    );
  });

  it("preserves supporting evidence URLs on the packet", async () => {
    const res = await PATCH(
      makePatchRequest({
        evidenceBindings: {
          customUrls: [
            " https://Loom.com/share/ProofDemo?sid=ABC ",
            "https://Notion.so/Launch-Notes?pvs=4",
            "https://Loom.com/share/ProofDemo?sid=ABC",
          ],
        },
      }),
      context,
    );

    expect(res.status).toBe(200);
    expect(updateProject).toHaveBeenCalledWith(
      "builder-1",
      "project-1",
      "builder-1",
      {
        evidenceBindings: {
          customUrls: [
            "https://Loom.com/share/ProofDemo?sid=ABC",
            "https://Notion.so/Launch-Notes?pvs=4",
          ],
        },
      },
    );
  });
});

describe("GET /api/builder/projects/[projectId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(verifyApiKey).mockResolvedValue(null);
    mockResolvedOwner();
  });

  it("allows authenticated users to read a project", async () => {
    const res = await GET(
      new Request("http://localhost/api/builder/projects/project-1", {
        headers: { Authorization: "Bearer mock-token" },
      }),
      context,
    );
    const data = (await res.json()) as { project?: { id: string } };

    expect(res.status).toBe(200);
    expect(data.project).toEqual(expect.objectContaining({ id: "project-1" }));
    expect(resolveReadableProject).toHaveBeenCalledWith(
      "project-1",
      "builder-1",
    );
  });

  it("allows API keys to read a project", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(mockUser);

    const res = await GET(
      new Request("http://localhost/api/builder/projects/project-1", {
        headers: { Authorization: "Bearer bp_mock" },
      }),
      context,
    );

    expect(res.status).toBe(200);
    expect(resolveReadableProject).toHaveBeenCalledWith(
      "project-1",
      "builder-1",
    );
  });

  it("projects collaborator reads without exposing the share credential", async () => {
    vi.mocked(resolveReadableProject).mockResolvedValue({
      project: projectFixture({
        privacy: "link",
        shareToken: "server-only-token",
        collaboratorIds: ["builder-1"],
      }),
      storageOwnerId: "storage-owner",
      isStorageOwner: false,
      access: "collaborator",
    } as any);

    const res = await GET(
      new Request("http://localhost/api/builder/projects/project-1", {
        headers: { Authorization: "Bearer mock-token" },
      }),
      context,
    );
    const data = (await res.json()) as Record<string, unknown>;

    expect(res.status).toBe(200);
    expect(data).not.toHaveProperty("shareToken");
    expect(data["project"]).not.toHaveProperty("shareToken");
  });

  it("returns 401 without auth or API key", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(null);

    const res = await GET(
      new Request("http://localhost/api/builder/projects/project-1"),
      context,
    );

    expect(res.status).toBe(401);
  });
});

describe("DELETE /api/builder/projects/[projectId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    mockResolvedOwner();
    vi.mocked(deleteProject).mockResolvedValue(undefined);
  });

  it("rechecks the acting owner inside the delete transaction", async () => {
    const response = await DELETE(
      new Request("http://localhost/api/builder/projects/project-1", {
        method: "DELETE",
        headers: { Authorization: "Bearer mock-token" },
      }),
      context,
    );

    expect(response.status).toBe(200);
    expect(deleteProject).toHaveBeenCalledWith(
      "builder-1",
      "project-1",
      "builder-1",
    );
  });

  it("returns a conflict when lifecycle or co-owner authority changed", async () => {
    vi.mocked(deleteProject).mockRejectedValueOnce(
      new ProjectLifecycleConflictError(
        "Remove all co-owners before deleting this Project",
      ),
    );

    const response = await DELETE(
      new Request("http://localhost/api/builder/projects/project-1", {
        method: "DELETE",
        headers: { Authorization: "Bearer mock-token" },
      }),
      context,
    );

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: "Remove all co-owners before deleting this Project",
    });
  });
});
