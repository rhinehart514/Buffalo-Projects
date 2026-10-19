import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/networkAuth", () => ({
  verifyBuilderSubject: vi.fn(),
}));

vi.mock("@/lib/apiKeyAuth", () => ({
  verifyApiKey: vi.fn(),
}));

vi.mock("@/services/projectService", () => ({
  createProject: vi.fn(),
  createProjectIdempotent: vi.fn(),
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
import { BuilderCapError } from "@/lib/builderCaps";
import { verifyBuilderSubject } from "@/lib/networkAuth";
import * as projectRepository from "@/projects/repository";
import {
  createProject,
  createProjectIdempotent,
} from "@/services/projectService";

const getBuilderProjects = vi.spyOn(projectRepository, "getMemberProjects");
const { GET, POST } = await import("../route");

const mockUser = { uid: "builder-1", email: "builder@example.com" };
const projectDates = {
  createdAt: new Date("2026-08-25T00:00:00.000Z"),
  lastActiveAt: new Date("2026-08-25T00:00:00.000Z"),
};

function projectFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: "project-1",
    builderId: "builder-1",
    title: "Proof Profile",
    description: "",
    privacy: "private",
    order: 0,
    ...projectDates,
    ...overrides,
  };
}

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
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(verifyApiKey).mockResolvedValue(null);
    vi.mocked(getBuilderProjects).mockResolvedValue([projectFixture()] as any);

    const res = await GET(makeGetRequest());
    const data = (await res.json()) as { projects: Array<{ id: string }> };

    expect(res.status).toBe(200);
    expect(data.projects).toEqual([
      expect.objectContaining({
        id: "project-1",
        builderId: "builder-1",
        title: "Proof Profile",
        privacy: "private",
      }),
    ]);
    expect(getBuilderProjects).toHaveBeenCalledWith("builder-1");
  });

  it("includes projects the caller co-owns", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilderProjects).mockResolvedValue([
      projectFixture({ id: "owned-project", title: "Owned" }),
      projectFixture({ id: "shared-project", title: "Shared" }),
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

  it("includes projects the caller collaborates on, read through the server", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue({
      ...mockUser,
      emailVerified: true,
      isAdmin: false,
    });
    const collaborated = [
      projectFixture({ id: "owned-project" }),
      projectFixture({
        id: "collaborated-project",
        builderId: "someone-else",
        collaboratorIds: ["builder-1"],
        shareToken: "owner-only-credential",
      }),
    ];
    // SAFETY: the route serializes only Project fields present in these fixtures.
    vi.mocked(getBuilderProjects).mockResolvedValue(collaborated as never);

    const res = await GET(makeGetRequest());
    const data: unknown = await res.json();

    expect(data).toEqual({
      projects: [
        expect.objectContaining({ id: "owned-project" }),
        expect.not.objectContaining({ shareToken: expect.anything() }),
      ],
    });
    expect(data).toMatchObject({
      projects: [{}, { id: "collaborated-project" }],
    });
  });

  it("does not expose project share credentials in owner adapter responses", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilderProjects).mockResolvedValue([
      projectFixture({ shareToken: "server-only-share-credential" }),
    ] as any);

    const res = await GET(makeGetRequest());
    const data = (await res.json()) as {
      projects: Array<Record<string, unknown>>;
    };

    expect(res.status).toBe(200);
    expect(data.projects[0]).not.toHaveProperty("shareToken");
  });

  it("returns 401 without auth or API key", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(null);

    const res = await GET(makeGetRequest());

    expect(res.status).toBe(401);
  });
});

describe("POST /api/builder/projects", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Use the process-local write budget instead of the .env.test Redis host.
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(createProject).mockResolvedValue(
      projectFixture({ slug: "proof-profile-abc123" }) as any,
    );
  });

  it("spends the per-Builder write budget before creating", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue({
      uid: "project-burst-builder",
      email: null,
      emailVerified: false,
      isAdmin: false,
    });
    // The write budget is 30 a minute; invalid bodies still spend it.
    for (let request = 0; request < 30; request += 1) {
      expect((await POST(makePostRequest({}))).status).toBe(400);
    }

    const res = await POST(makePostRequest({ title: "Spam" }));

    expect(res.status).toBe(429);
    expect(createProject).not.toHaveBeenCalled();
  });

  it("answers a clear 409 at the 200-project cap", async () => {
    vi.mocked(createProject).mockRejectedValueOnce(
      new BuilderCapError("projects", 200),
    );

    const res = await POST(makePostRequest({ title: "One more" }));

    expect(res.status).toBe(409);
    await expect(res.json()).resolves.toMatchObject({
      code: "BUILDER_CAP_REACHED",
      cap: 200,
      error: expect.stringContaining("200 projects"),
    });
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

  it("uses the same reserved Project for an MCP idempotency key", async () => {
    // SAFETY: The route only reads the project fields supplied by this focused fixture.
    vi.mocked(createProjectIdempotent).mockResolvedValue(
      projectFixture({ privacy: "link" }) as never,
    );
    const request = makePostRequest({ title: "Shared draft", privacy: "link" });
    request.headers.set("Idempotency-Key", `mcp:${"a".repeat(64)}`);
    const res = await POST(request);
    expect(res.status).toBe(201);
    expect(createProjectIdempotent).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({ title: "Shared draft", privacy: "link" }),
      `mcp:${"a".repeat(64)}`,
    );
    expect(createProject).not.toHaveBeenCalled();
  });

  it("returns a new link credential only in the owner creation response", async () => {
    vi.mocked(createProject).mockResolvedValue(
      projectFixture({
        privacy: "link",
        shareToken: "new-owner-share-token",
      }) as any,
    );

    const res = await POST(
      makePostRequest({ title: "Shared draft", privacy: "link" }),
    );
    const data = (await res.json()) as {
      project: Record<string, unknown>;
      shareToken?: string;
    };

    expect(res.status).toBe(201);
    expect(data.project).not.toHaveProperty("shareToken");
    expect(data.shareToken).toBe("new-owner-share-token");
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
    expect(data.error).toBe("Invalid project data");
    expect(createProject).not.toHaveBeenCalled();
  });

  it.each([
    { title: "Bad stage", stage: "funded" },
    { title: "Bad category", category: "platform" },
    { title: "Bad URL", projectUrl: "javascript:alert(1)" },
    {
      title: "Retired application packet",
      applicationAssets: { resumeBullet: "Retired" },
    },
    {
      title: "Retired commerce binding",
      evidenceBindings: { squareCatalogCategory: "retired" },
    },
  ])("rejects invalid contract values before persistence", async (body) => {
    const res = await POST(makePostRequest(body));
    const data = (await res.json()) as { error?: string; issues?: unknown[] };

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid project data");
    expect(data.issues).not.toHaveLength(0);
    expect(createProject).not.toHaveBeenCalled();
  });

  it("returns 401 when unauthenticated", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(null);

    const request = makePostRequest({ title: "Proof Profile" });
    const res = await POST(request);

    expect(res.status).toBe(401);
    expect(verifyBuilderSubject).toHaveBeenCalledWith(request, {
      requireBuilder: true,
    });
    expect(createProject).not.toHaveBeenCalled();
  });
});
