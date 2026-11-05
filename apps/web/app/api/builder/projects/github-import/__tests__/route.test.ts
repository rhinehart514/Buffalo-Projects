import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/http/networkAuth", () => ({
  verifyBuilderSubject: vi.fn(),
}));

vi.mock("@/services/domainService", () => ({
  getBuilder: vi.fn(),
}));

vi.mock("@/projects/repository", () => ({
  getProjects: vi.fn(),
}));
vi.mock("@/services/projectService", () => ({
  createProject: vi.fn(),
}));

import { POST } from "../route";
import { BuilderCapError } from "@/lib/builderCaps";
import { verifyBuilderSubject } from "@/lib/http/networkAuth";
import { createProject } from "@/services/projectService";
import { getProjects } from "@/projects/repository";

const mockUser = { uid: "builder-1", email: "builder@example.com" };

function makePostRequest(body: Record<string, unknown>) {
  return new Request("http://localhost/api/builder/projects/github-import", {
    method: "POST",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/builder/projects/github-import", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Use the process-local write budget instead of the .env.test Redis host.
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(getProjects).mockResolvedValue([]);
    vi.mocked(createProject).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "launch-kit",
      privacy: "private",
      githubRepoUrl: "https://github.com/acme/launch-kit",
    } as any);
  });

  it("spends the per-Builder write budget before importing", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue({
      uid: "import-burst-builder",
      email: null,
      emailVerified: false,
      isAdmin: false,
    });
    // The write budget is 30 a minute; malformed bodies still spend it.
    for (let request = 0; request < 30; request += 1) {
      expect((await POST(makePostRequest({}))).status).toBe(400);
    }
    const res = await POST(
      makePostRequest({
        repos: [{ name: "a", url: "https://github.com/acme/a" }],
      }),
    );
    expect(res.status).toBe(429);
    expect(createProject).not.toHaveBeenCalled();
  });

  it("stops at the project cap and reports what was imported", async () => {
    // SAFETY: the route only counts and returns the created Project.
    const imported = { id: "project-a" } as any;
    vi.mocked(createProject)
      .mockResolvedValueOnce(imported)
      .mockRejectedValueOnce(new BuilderCapError("projects", 200));
    const repos = [
      { name: "a", url: "https://github.com/acme/a" },
      { name: "b", url: "https://github.com/acme/b" },
      { name: "c", url: "https://github.com/acme/c" },
    ];

    const partial = await POST(makePostRequest({ repos }));
    expect(partial.status).toBe(201);
    await expect(partial.json()).resolves.toMatchObject({
      imported: 1,
      capReached: true,
    });
    expect(createProject).toHaveBeenCalledTimes(2);

    vi.mocked(createProject).mockRejectedValueOnce(
      new BuilderCapError("projects", 200),
    );
    const none = await POST(makePostRequest({ repos }));
    expect(none.status).toBe(409);
  });

  it("imports GitHub repos as private projects for review before publishing", async () => {
    const res = await POST(
      makePostRequest({
        repos: [
          {
            name: "launch-kit",
            url: "https://github.com/acme/launch-kit",
            description: "Launch readiness toolkit",
            language: "TypeScript",
          },
        ],
      }),
    );
    const data = (await res.json()) as { imported?: number };

    expect(res.status).toBe(201);
    expect(data.imported).toBe(1);
    expect(createProject).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({
        title: "launch-kit",
        description: "Launch readiness toolkit",
        githubRepoUrl: "https://github.com/acme/launch-kit",
        privacy: "private",
      }),
    );
  });

  it("validates every repository before importing any", async () => {
    const response = await POST(
      makePostRequest({
        repos: [
          { name: "valid", url: "https://github.com/acme/valid" },
          { name: "", url: "https://github.com/acme/invalid" },
        ],
      }),
    );
    expect(response.status).toBe(400);
    expect(createProject).not.toHaveBeenCalled();
  });

  it("returns 400 for malformed JSON", async () => {
    const response = await POST(
      new Request("http://localhost/api/builder/projects/github-import", {
        method: "POST",
        body: "{",
      }),
    );
    expect(response.status).toBe(400);
    expect(createProject).not.toHaveBeenCalled();
  });

  it("deduplicates repeated repositories in one request", async () => {
    const repo = { name: "valid", url: "https://github.com/acme/valid" };
    const response = await POST(makePostRequest({ repos: [repo, repo] }));
    expect(response.status).toBe(201);
    expect(createProject).toHaveBeenCalledTimes(1);
  });

  it("skips repos that are already imported", async () => {
    vi.mocked(getProjects).mockResolvedValue([
      {
        id: "existing",
        builderId: "builder-1",
        title: "launch-kit",
        githubRepoUrl: "https://github.com/acme/launch-kit",
      } as any,
    ]);

    const res = await POST(
      makePostRequest({
        repos: [
          {
            name: "launch-kit",
            url: "https://github.com/acme/launch-kit/",
          },
        ],
      }),
    );
    const data = (await res.json()) as {
      projects?: unknown[];
      imported?: number;
    };

    expect(res.status).toBe(201);
    expect(data.projects).toEqual([]);
    expect(data.imported).toBe(0);
    expect(createProject).not.toHaveBeenCalled();
  });
});
