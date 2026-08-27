import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  verifyAuth: vi.fn(),
}));

vi.mock("@/lib/apiKeyAuth", () => ({
  verifyApiKey: vi.fn(),
}));

vi.mock("@/services/projectService", () => ({
  createProject: vi.fn(),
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
  withRandomSuffix: vi.fn((value: string) => `${value}-abc123`),
}));

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import * as domainService from "@/services/domainService";
import { createProject } from "@/services/projectService";

const getBuilderProjects = vi.spyOn(domainService, "getBuilderProjects");
const { GET, POST } = await import("../route");

const mockUser = { uid: "builder-1", email: "builder@example.com" };

function makeGetRequest() {
  return new Request("http://localhost/api/builder/projects", {
    method: "GET",
    headers: { Authorization: "Bearer mock-token" },
  });
}

function makePostRequest(body: Record<string, unknown>) {
  return new Request("http://localhost/api/builder/projects", {
    method: "POST",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

describe("GET /api/builder/projects", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allows authenticated users to list projects", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(verifyApiKey).mockResolvedValue(null);
    vi.mocked(getBuilderProjects).mockResolvedValue([
      { id: "project-1", title: "Proof Profile" },
    ] as any);

    const res = await GET(makeGetRequest());
    const data = (await res.json()) as { projects: Array<{ id: string }> };

    expect(res.status).toBe(200);
    expect(data.projects).toEqual([
      { id: "project-1", title: "Proof Profile" },
    ]);
    expect(getBuilderProjects).toHaveBeenCalledWith("builder-1");
  });

  it("includes projects the caller co-owns", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilderProjects).mockResolvedValue([
      { id: "owned-project", title: "Owned" },
      { id: "shared-project", title: "Shared" },
    ] as any);

    const res = await GET(makeGetRequest());
    const data = (await res.json()) as { projects: Array<{ id: string }> };

    expect(res.status).toBe(200);
    expect(data.projects.map((project) => project.id)).toEqual([
      "owned-project",
      "shared-project",
    ]);
    expect(getBuilderProjects).toHaveBeenCalledWith("builder-1");
  });

  it("returns 401 without auth or API key", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(null);

    const res = await GET(makeGetRequest());

    expect(res.status).toBe(401);
  });
});

describe("POST /api/builder/projects", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(createProject).mockResolvedValue({
      id: "project-1",
      title: "Proof Profile",
      slug: "proof-profile-abc123",
      privacy: "private",
    } as any);
  });

  it("creates a private project with a generated slug by default", async () => {
    const res = await POST(
      makePostRequest({
        title: "Proof Profile",
        description: "A profile that proves what was built.",
        category: "design",
        primarySkills: ["UX research", "Product design"],
        proofStatements: ["Shows evidence-backed project work."],
        projectUrl: "https://example.com",
      }),
    );
    const data = (await res.json()) as {
      project?: { id: string; slug: string; privacy: string };
    };

    expect(res.status).toBe(201);
    expect(data.project).toEqual(
      expect.objectContaining({
        id: "project-1",
        slug: "proof-profile-abc123",
        privacy: "private",
      }),
    );
    expect(createProject).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({
        title: "Proof Profile",
        description: "A profile that proves what was built.",
        slug: "proof-profile-abc123",
        privacy: "private",
        category: "design",
        primarySkills: ["UX research", "Product design"],
        proofStatements: ["Shows evidence-backed project work."],
        projectUrl: "https://example.com",
      }),
    );
  });

  it("preserves supporting evidence URLs when creating a project page", async () => {
    const res = await POST(
      makePostRequest({
        title: "Mixed Artifact Packet",
        evidenceBindings: {
          customUrls: [
            " https://Figma.com/file/ProofFlow?node-id=1 ",
            "https://docs.google.com/presentation/d/DeckID?usp=sharing",
            "",
            "https://Figma.com/file/ProofFlow?node-id=1",
          ],
        },
      }),
    );

    expect(res.status).toBe(201);
    expect(createProject).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({
        evidenceBindings: {
          customUrls: [
            "https://Figma.com/file/ProofFlow?node-id=1",
            "https://docs.google.com/presentation/d/DeckID?usp=sharing",
          ],
        },
      }),
    );
  });

  it("rejects empty project titles", async () => {
    const res = await POST(makePostRequest({ title: "   " }));
    const data = (await res.json()) as { error?: string };

    expect(res.status).toBe(400);
    expect(data.error).toBe("title is required");
    expect(createProject).not.toHaveBeenCalled();
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);

    const res = await POST(makePostRequest({ title: "Proof Profile" }));

    expect(res.status).toBe(401);
    expect(createProject).not.toHaveBeenCalled();
  });
});
