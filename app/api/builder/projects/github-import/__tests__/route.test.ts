import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  verifyAuth: vi.fn(),
}));

vi.mock("@/services/acceleratorService", () => ({
  getBuilder: vi.fn(),
}));

vi.mock("@/services/projectService", () => ({
  getProjects: vi.fn(),
  createProject: vi.fn(),
}));

import { POST } from "../route";
import { verifyAuth } from "@/lib/auth";
import { createProject, getProjects } from "@/services/projectService";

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
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getProjects).mockResolvedValue([]);
    vi.mocked(createProject).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "launch-kit",
      privacy: "private",
      githubRepoUrl: "https://github.com/acme/launch-kit",
    } as any);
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
