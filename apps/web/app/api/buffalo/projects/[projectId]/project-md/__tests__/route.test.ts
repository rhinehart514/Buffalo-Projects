import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  verifyAuth: vi.fn(),
}));

vi.mock("@/lib/apiKeyAuth", () => ({
  verifyApiKey: vi.fn(),
}));

vi.mock("@/services/projectService", () => ({
  getProject: vi.fn(),
  updateProject: vi.fn(),
}));

vi.mock("@/utils/logger", () => ({
  logger: {
    error: vi.fn(),
  },
}));

import { GET, PUT } from "../route";
import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import { getProject, updateProject } from "@/services/projectService";

const mockUser = { uid: "builder-1", email: "builder@example.com" };
const context = { params: Promise.resolve({ projectId: "project-1" }) };
const existingProject = {
  id: "project-1",
  builderId: "builder-1",
  title: "Launch Kit",
  description:
    "I built a launch kit that helps student founders prepare a credible work record.",
  privacy: "private",
  stage: "building",
  category: "software",
  primarySkills: ["React"],
  proofStatements: ["Built the first draft.", "Collected reviewer feedback."],
  currentAsk: "I want feedback on the launch narrative.",
  createdAt: new Date("2026-05-01T00:00:00Z"),
  lastActiveAt: new Date("2026-05-02T00:00:00Z"),
};

function request(method: string, body?: unknown) {
  return new Request(
    "http://localhost/api/buffalo/projects/project-1/project-md",
    {
      method,
      headers: {
        Authorization: "Bearer mock-token",
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
  );
}

describe("/api/buffalo/projects/[projectId]/project-md", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(verifyApiKey).mockResolvedValue(null);
    vi.mocked(getProject).mockResolvedValue(existingProject as any);
    vi.mocked(updateProject).mockResolvedValue(undefined);
  });

  it("returns project.md plus a hash for authenticated users", async () => {
    const response = await GET(request("GET"), context);
    const data = (await response.json()) as {
      markdown?: string;
      hash?: string;
    };

    expect(response.status).toBe(200);
    expect(data.markdown).toContain("# Launch Kit");
    expect(data.hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("allows API keys for CLI sync reads", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(mockUser);

    const response = await GET(request("GET"), context);

    expect(response.status).toBe(200);
    expect(getProject).toHaveBeenCalledWith("builder-1", "project-1");
  });

  it("updates project fields from markdown", async () => {
    vi.mocked(getProject)
      .mockResolvedValueOnce(existingProject as any)
      .mockResolvedValueOnce({
        ...existingProject,
        title: "Updated Kit",
      } as any);

    const response = await PUT(
      request("PUT", {
        markdown: [
          "# Updated Kit",
          "",
          "## Summary",
          "I built an updated launch kit for students preparing credible work records.",
          "",
          "## What this shows",
          "- Built a cleaner proof flow.",
          "- Added evidence guidance.",
          "",
          "## Evidence",
          "- https://github.com/example/launch-kit",
          "",
          "## Skills demonstrated",
          "- Product writing: clarified the narrative.",
          "",
          "## Current ask",
          "I want feedback from a mentor.",
          "",
        ].join("\n"),
      }),
      context,
    );

    expect(response.status).toBe(200);
    expect(updateProject).toHaveBeenCalledWith(
      "builder-1",
      "project-1",
      expect.objectContaining({
        title: "Updated Kit",
        githubRepoUrl: "https://github.com/example/launch-kit",
      }),
    );
  });

  it.each(["public", "link"] as const)(
    "preserves %s visibility because project.md/v0.1 has no privacy field",
    async (privacy) => {
      vi.mocked(getProject)
        .mockResolvedValueOnce({ ...existingProject, privacy } as any)
        .mockResolvedValueOnce({ ...existingProject, privacy } as any);

      const response = await PUT(
        request("PUT", {
          markdown: "# Updated Kit\n\n## Summary\nStill public.",
        }),
        context,
      );

      expect(response.status).toBe(200);
      const update = vi.mocked(updateProject).mock.calls[0]?.[2];
      expect(update).not.toHaveProperty("privacy");
    },
  );

  it("refuses stale writes without force", async () => {
    const response = await PUT(
      request("PUT", {
        markdown: "# Updated Kit",
        lastPulledHash: "stale",
      }),
      context,
    );
    const data = (await response.json()) as { error?: string; hash?: string };

    expect(response.status).toBe(409);
    expect(data.error).toContain("changed since last pull");
    expect(data.hash).toMatch(/^[a-f0-9]{64}$/);
    expect(updateProject).not.toHaveBeenCalled();
  });
});
