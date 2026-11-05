import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/http/requestRateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock("@/services/domainService", () => ({
  getBuilderByHandle: vi.fn(),
}));

vi.mock("@/projects/repository", () => ({
  getBuilderProjects: vi.fn(),
  isProjectVisibleOnBuilderPage: vi.fn(
    (
      project: {
        builderId?: string;
        coOwnerIds?: string[];
        ownerPageHidden?: string[];
        ownerPageVisible?: string[];
      },
      builderId: string,
    ) =>
      !(project.ownerPageHidden ?? []).includes(builderId) &&
      (project.builderId === builderId ||
        !(project.coOwnerIds ?? []).includes(builderId) ||
        (project.ownerPageVisible ?? []).includes(builderId)),
  ),
}));

import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { getBuilderProjects } from "@/projects/repository";
import { getBuilderByHandle } from "@/services/domainService";
import { GET } from "../route";

const params = { params: Promise.resolve({ handle: "jordan" }) };

function request(path = "http://localhost/api/builders/jordan") {
  return new Request(path, { method: "GET" });
}

describe("GET /api/builders/[handle]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true } as any);
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      handle: "jordan",
      name: "Jordan Builder",
      privacy: "public",
      track: "builder",
      tags: [],
      mode: "solo",
    } as any);
    vi.mocked(getBuilderProjects).mockResolvedValue([]);
  });

  it("does not expose every link-only project when a profile token is present", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      handle: "jordan",
      name: "Jordan Builder",
      privacy: "link",
      shareToken: "profile-token",
      track: "builder",
      tags: [],
      mode: "solo",
    } as any);
    vi.mocked(getBuilderProjects).mockResolvedValue([
      {
        id: "public-project",
        title: "Public Project",
        privacy: "public",
      },
      {
        id: "link-project",
        title: "Link Project",
        privacy: "link",
        shareToken: "other-project-token",
      },
    ] as any);

    const res = await GET(
      request("http://localhost/api/builders/jordan?token=profile-token"),
      params,
    );
    const data = (await res.json()) as { projects: Array<{ title: string }> };

    expect(res.status).toBe(200);
    expect(data.projects.map((p) => p.title)).toEqual(["Public Project"]);
  });

  it("exposes only the project matching an exact project token", async () => {
    vi.mocked(getBuilderProjects).mockResolvedValue([
      {
        id: "public-project",
        title: "Public Project",
        privacy: "public",
      },
      {
        id: "link-project",
        title: "Link Project",
        privacy: "link",
        shareToken: "real-token",
      },
      {
        id: "other-link-project",
        title: "Other Link Project",
        privacy: "link",
        shareToken: "other-token",
      },
    ] as any);

    const res = await GET(
      request("http://localhost/api/builders/jordan?token=real-token"),
      params,
    );
    const data = (await res.json()) as { projects: Array<{ title: string }> };

    expect(res.status).toBe(200);
    expect(data.projects.map((p) => p.title)).toEqual([
      "Public Project",
      "Link Project",
    ]);
  });

  it("does not expose a private project with its stale former token", async () => {
    vi.mocked(getBuilderProjects).mockResolvedValue([
      {
        id: "private-project",
        title: "Must Stay Private",
        privacy: "private",
        shareToken: "stale-token",
      },
    ] as any);

    const res = await GET(
      request("http://localhost/api/builders/jordan?token=stale-token"),
      params,
    );
    const data = (await res.json()) as { projects: unknown[] };

    expect(res.status).toBe(200);
    expect(data.projects).toEqual([]);
  });

  it("filters GitHub stats to repos attached to visible projects", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      handle: "jordan",
      name: "Jordan Builder",
      privacy: "public",
      track: "builder",
      tags: [],
      mode: "solo",
      githubStats: {
        commitActivity: Array.from({ length: 52 }, () => 2),
        languages: { TypeScript: 100, Python: 100 },
        totalStars: 12,
        totalForks: 5,
        repoCount: 2,
        syncedAt: "2026-05-12T12:00:00.000Z",
        topRepos: [
          {
            name: "public-repo",
            url: "https://github.com/jordan/public-repo",
            stars: 10,
            forks: 4,
            language: "TypeScript",
            description: "Visible",
            updatedAt: "2026-05-12T12:00:00.000Z",
          },
          {
            name: "hidden-repo",
            url: "https://github.com/jordan/hidden-repo",
            stars: 2,
            forks: 1,
            language: "Python",
            description: "Hidden",
            updatedAt: "2026-05-12T12:00:00.000Z",
          },
        ],
        recentCommits: [
          {
            repo: "public-repo",
            message: "Public commit",
            sha: "abc123",
            date: "2026-05-12T12:00:00.000Z",
          },
          {
            repo: "hidden-repo",
            message: "Hidden commit",
            sha: "def456",
            date: "2026-05-12T12:00:00.000Z",
          },
        ],
        releases: [],
      },
    } as any);
    vi.mocked(getBuilderProjects).mockResolvedValue([
      {
        id: "public-project",
        title: "Public Project",
        privacy: "public",
        githubRepoUrl: "https://github.com/jordan/public-repo",
      },
      {
        id: "link-project",
        title: "Link Project",
        privacy: "link",
        shareToken: "link-token",
        githubRepoUrl: "https://github.com/jordan/hidden-repo",
      },
    ] as any);

    const res = await GET(request(), params);
    const data = (await res.json()) as {
      builder: {
        githubStats: {
          topRepos: Array<{ name: string }>;
          recentCommits: Array<{ message: string }>;
          languages: Record<string, number>;
          totalStars: number;
        } | null;
      };
    };

    expect(res.status).toBe(200);
    expect(data.builder.githubStats?.topRepos.map((repo) => repo.name)).toEqual(
      ["public-repo"],
    );
    expect(
      data.builder.githubStats?.recentCommits.map((commit) => commit.message),
    ).toEqual(["Public commit"]);
    expect(data.builder.githubStats?.languages).toEqual({ TypeScript: 1 });
    expect(data.builder.githubStats?.totalStars).toBe(10);
  });
});
