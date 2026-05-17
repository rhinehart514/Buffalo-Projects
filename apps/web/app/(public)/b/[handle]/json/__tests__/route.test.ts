import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/acceleratorService", () => ({
  getBuilderByHandle: vi.fn(),
  getBuilderProjects: vi.fn(),
  getVouchesForBuilder: vi.fn(),
}));

vi.mock("@/services/workEntryService", () => ({
  getWorkEntries: vi.fn(),
}));

vi.mock("@/utils/env", () => ({
  getSiteUrl: vi.fn(() => "https://buffalo.test"),
}));

import { GET } from "../route";
import {
  getBuilderByHandle,
  getBuilderProjects,
  getVouchesForBuilder,
} from "@/services/acceleratorService";
import { getWorkEntries } from "@/services/workEntryService";

const params = { params: Promise.resolve({ handle: "jordan" }) };

describe("GET /b/[handle]/json", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
      track: "builder",
      tags: [],
    } as any);
    vi.mocked(getVouchesForBuilder).mockResolvedValue([]);
    vi.mocked(getWorkEntries).mockResolvedValue([]);
  });

  it("does not expose private projects for an arbitrary token", async () => {
    vi.mocked(getBuilderProjects).mockResolvedValue([
      {
        id: "public-project",
        title: "Public Project",
        privacy: "public",
      },
      {
        id: "private-project",
        title: "Private Project",
        privacy: "private",
        shareToken: "real-token",
      },
    ] as any);

    const res = await GET(
      new Request("https://buffalo.test/b/jordan/json?token=random"),
      params,
    );
    const data = (await res.json()) as {
      projects: Array<{ title: string }>;
    };

    expect(res.status).toBe(200);
    expect(data.projects.map((p) => p.title)).toEqual(["Public Project"]);
  });

  it("exposes only the private project matching a real share token", async () => {
    vi.mocked(getBuilderProjects).mockResolvedValue([
      {
        id: "private-project",
        title: "Private Project",
        privacy: "private",
        shareToken: "real-token",
      },
      {
        id: "other-private-project",
        title: "Other Private Project",
        privacy: "private",
        shareToken: "other-token",
      },
    ] as any);

    const res = await GET(
      new Request("https://buffalo.test/b/jordan/json?token=real-token"),
      params,
    );
    const data = (await res.json()) as {
      projects: Array<{ title: string }>;
    };

    expect(res.status).toBe(200);
    expect(data.projects.map((p) => p.title)).toEqual(["Private Project"]);
  });

  it("keeps link-only projects hidden unless their token is present", async () => {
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
        shareToken: "link-token",
      },
    ] as any);

    const publicRes = await GET(
      new Request("https://buffalo.test/b/jordan/json"),
      params,
    );
    const publicData = (await publicRes.json()) as {
      projects: Array<{ title: string }>;
    };

    expect(publicData.projects.map((p) => p.title)).toEqual(["Public Project"]);

    const linkRes = await GET(
      new Request("https://buffalo.test/b/jordan/json?token=link-token"),
      params,
    );
    const linkData = (await linkRes.json()) as {
      projects: Array<{ title: string }>;
    };

    expect(linkRes.status).toBe(200);
    expect(linkData.projects.map((p) => p.title)).toEqual([
      "Public Project",
      "Link Project",
    ]);
  });

  it("filters project-linked work logs and vouches to visible projects", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
      track: "builder",
      tags: [],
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
            name: "private-repo",
            url: "https://github.com/jordan/private-repo",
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
            message: "public commit",
            sha: "abc123",
            date: "2026-05-12T12:00:00.000Z",
          },
          {
            repo: "private-repo",
            message: "secret commit",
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
        id: "private-project",
        title: "Private Project",
        privacy: "private",
        shareToken: "private-token",
        githubRepoUrl: "https://github.com/jordan/private-repo",
      },
    ] as any);
    vi.mocked(getWorkEntries).mockResolvedValue([
      {
        id: "entry-public",
        projectId: "public-project",
        source: "github_commit",
        occurredAt: new Date("2026-05-01T12:00:00.000Z"),
        githubData: {
          repoName: "public-repo",
          message: "public commit",
        },
      },
      {
        id: "entry-private",
        projectId: "private-project",
        source: "github_commit",
        occurredAt: new Date("2026-05-02T12:00:00.000Z"),
        githubData: {
          repoName: "private-repo",
          message: "secret commit",
        },
      },
      {
        id: "entry-builder-level",
        source: "manual",
        occurredAt: new Date("2026-05-03T12:00:00.000Z"),
      },
    ] as any);
    vi.mocked(getVouchesForBuilder).mockResolvedValue([
      {
        id: "vouch-public",
        projectId: "public-project",
        authorName: "Public Mentor",
        authorRole: "TA",
        text: "Saw the public project.",
        completedAt: new Date("2026-05-04T12:00:00.000Z"),
      },
      {
        id: "vouch-private",
        projectId: "private-project",
        authorName: "Private Mentor",
        authorRole: "TA",
        text: "Saw the private project.",
        completedAt: new Date("2026-05-05T12:00:00.000Z"),
      },
      {
        id: "vouch-builder",
        authorName: "General Mentor",
        authorRole: "Mentor",
        text: "Saw the builder work.",
        completedAt: new Date("2026-05-06T12:00:00.000Z"),
      },
    ] as any);

    const publicRes = await GET(
      new Request("https://buffalo.test/b/jordan/json"),
      params,
    );
    const publicData = (await publicRes.json()) as {
      github: {
        topRepos: Array<{ name: string }>;
        recentCommits: Array<{ message: string }>;
      } | null;
      workLog: Array<{ github?: { message?: string | null } }>;
      vouches: Array<{ text: string | null }>;
      vouchCount: number;
    };

    expect(publicData.github?.topRepos.map((repo) => repo.name)).toEqual([
      "public-repo",
    ]);
    expect(
      publicData.github?.recentCommits.map((commit) => commit.message),
    ).toEqual(["public commit"]);
    expect(publicData.workLog.map((entry) => entry.github?.message)).toEqual([
      "public commit",
      undefined,
    ]);
    expect(publicData.vouches.map((vouch) => vouch.text)).toEqual([
      "Saw the public project.",
      "Saw the builder work.",
    ]);
    expect(publicData.vouchCount).toBe(2);

    const privateRes = await GET(
      new Request("https://buffalo.test/b/jordan/json?token=private-token"),
      params,
    );
    const privateData = (await privateRes.json()) as {
      github: {
        topRepos: Array<{ name: string }>;
        recentCommits: Array<{ message: string }>;
      } | null;
      workLog: Array<{ github?: { message?: string | null } }>;
      vouches: Array<{ text: string | null }>;
      vouchCount: number;
    };

    expect(privateData.github?.topRepos.map((repo) => repo.name)).toEqual([
      "public-repo",
      "private-repo",
    ]);
    expect(
      privateData.github?.recentCommits.map((commit) => commit.message),
    ).toEqual(["public commit", "secret commit"]);
    expect(privateData.workLog.map((entry) => entry.github?.message)).toEqual([
      "public commit",
      "secret commit",
      undefined,
    ]);
    expect(privateData.vouches.map((vouch) => vouch.text)).toEqual([
      "Saw the public project.",
      "Saw the private project.",
      "Saw the builder work.",
    ]);
    expect(privateData.vouchCount).toBe(3);
  });
});
