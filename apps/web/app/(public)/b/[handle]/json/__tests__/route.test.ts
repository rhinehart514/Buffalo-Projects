import { beforeEach, describe, expect, it, vi } from "vitest";
import type * as EnvModule from "@/utils/env";

vi.mock("@/services/domainService", () => ({
  getBuilderByHandle: vi.fn(),
  getBuilderProjects: vi.fn(),
  getVouchesForBuilder: vi.fn(),
  getProjectOwnerCredits: vi.fn(async () => []),
  isProjectVisibleOnBuilderPage: (
    project: {
      builderId: string;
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
}));

// The JSON route reads its timeline through the single public-visibility
// chokepoint (workEntryService.getPublicWorkLog), which reads work entries.
// Stubbing getWorkEntries exercises the real getPublicWorkLog composition.
// getPublicWorkLog and getWorkEntries live in the same module, so an intra-
// module call can't see the exported mock. Re-implement the pure chokepoint
// composition here against the mocked storage read — same rule the service
// applies (public entries, scoped to visible projects, newest-first), so the
// route's wiring is exercised end to end without touching Firestore.
const { mockGetWorkEntries } = vi.hoisted(() => ({
  mockGetWorkEntries: vi.fn(),
}));
vi.mock("@/projects/visibility", () => ({
  resolveVisibleProjectIds: (
    builderId: string,
    projects: Array<{
      id: string;
      privacy?: string;
      shareToken?: string | null;
      ownerPageHidden?: string[];
      ownerPageVisible?: string[];
    }>,
    token?: string,
  ) =>
    new Set(
      projects
        .filter(
          (p) =>
            (p.privacy === "public" ||
              Boolean(
                token && p.privacy === "link" && p.shareToken === token,
              )) &&
            !(p.ownerPageHidden ?? []).includes(builderId) &&
            (p.builderId === builderId ||
              !(p.coOwnerIds ?? []).includes(builderId) ||
              (p.ownerPageVisible ?? []).includes(builderId)),
        )
        .map((p) => p.id),
    ),
  hasActiveProjectShareToken: (
    project: { privacy?: string; shareToken?: string | null },
    token?: string,
  ) =>
    Boolean(
      token && project.privacy === "link" && project.shareToken === token,
    ),
}));

vi.mock("@/services/workEntryService", () => ({
  getWorkEntries: mockGetWorkEntries,
  getPublicWorkLog: async (
    builderId: string,
    opts: { visibleProjectIds: Set<string>; limit?: number },
  ) => {
    const entries = await mockGetWorkEntries(builderId, {
      publicOnly: true,
      ...(opts.limit ? { limit: opts.limit } : {}),
    }).catch(() => []);
    return entries
      .filter(
        (e: { projectId?: string }) =>
          !e.projectId || opts.visibleProjectIds.has(e.projectId),
      )
      .sort(
        (a: { occurredAt: Date }, b: { occurredAt: Date }) =>
          b.occurredAt.getTime() - a.occurredAt.getTime(),
      );
  },
}));

vi.mock("@/utils/env", async (importActual) => {
  const actual = await importActual<typeof EnvModule>();
  return {
    ...actual,
    getSiteUrl: vi.fn(() => "https://buffalo.test"),
  };
});

import { GET } from "../route";
import {
  getBuilderByHandle,
  getBuilderProjects,
  getVouchesForBuilder,
} from "@/services/domainService";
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

  it("degrades to a valid record instead of 500ing when an enrichment read throws", async () => {
    // Reproduces the prod outage: a missing Firestore composite index makes a
    // sub-read throw `9 FAILED_PRECONDITION`. The builder identity still
    // resolves, so the agent contract must return 200 with the sections it can
    // serve — never a hard 500 that blanks the whole twin for every agent.
    const indexError = Object.assign(
      new Error("9 FAILED_PRECONDITION: The query requires an index."),
      { code: 9 },
    );
    vi.mocked(getBuilderProjects).mockRejectedValue(indexError);
    vi.mocked(getVouchesForBuilder).mockRejectedValue(indexError);

    const res = await GET(
      new Request("https://buffalo.test/b/jordan/json"),
      params,
    );
    const data = (await res.json()) as {
      handle: string;
      projects: unknown[];
      vouches: unknown[];
      vouchCount: number;
    };

    expect(res.status).toBe(200);
    expect(data.handle).toBe("jordan");
    expect(data.projects).toEqual([]);
    expect(data.vouches).toEqual([]);
    expect(data.vouchCount).toBe(0);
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

  it("exposes only the link-only project matching a real share token", async () => {
    vi.mocked(getBuilderProjects).mockResolvedValue([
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
      new Request("https://buffalo.test/b/jordan/json?token=real-token"),
      params,
    );
    const data = (await res.json()) as {
      projects: Array<{ title: string }>;
    };

    expect(res.status).toBe(200);
    expect(data.projects.map((p) => p.title)).toEqual(["Link Project"]);
  });

  it("does not revive a private project with its stale former token", async () => {
    vi.mocked(getBuilderProjects).mockResolvedValue([
      {
        id: "private-project",
        title: "Private Project",
        privacy: "private",
        shareToken: "stale-token",
      },
    ] as any);

    const res = await GET(
      new Request("https://buffalo.test/b/jordan/json?token=stale-token"),
      params,
    );
    const data = (await res.json()) as {
      projects: Array<{ title: string }>;
    };

    expect(res.status).toBe(200);
    expect(data.projects).toEqual([]);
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

  it("emits a richer builder record for agents", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
      track: "builder",
      tags: ["nextjs"],
      oneLiner: "Builds useful tools fast.",
      lastActiveAt: new Date("2026-05-10T12:00:00.000Z"),
      createdAt: new Date("2026-05-01T12:00:00.000Z"),
    } as any);
    vi.mocked(getBuilderProjects).mockResolvedValue([
      {
        id: "project-1",
        slug: "ride-match",
        title: "RideMatch",
        description: "Real-time ride matching.",
        privacy: "public",
        projectUrl: "https://ride.example",
        githubRepoUrl: "https://github.com/jordan/ride-match",
        proofStatements: ["Matched riders in under 200ms."],
        evidenceBindings: {
          customUrls: ["https://docs.example/ride-match"],
        },
        lastActiveAt: new Date("2026-05-09T12:00:00.000Z"),
      },
    ] as any);
    vi.mocked(getWorkEntries).mockResolvedValue([
      {
        id: "entry-1",
        projectId: "project-1",
        title: "Shipped dispatch queue",
        annotation: "Reduced pairing latency.",
        source: "mcp",
        occurredAt: new Date("2026-05-09T14:00:00.000Z"),
      },
    ] as any);
    vi.mocked(getVouchesForBuilder).mockResolvedValue([
      {
        id: "vouch-1",
        projectId: "project-1",
        authorName: "Mentor",
        authorRole: "TA",
        relationship: "Observed build",
        text: "Saw Jordan demo it.",
        contribution: "Built the matching logic.",
        outcome: "Working demo.",
        completedAt: new Date("2026-05-10T14:00:00.000Z"),
      },
    ] as any);

    const res = await GET(
      new Request("https://buffalo.test/b/jordan/json"),
      params,
    );
    const data = (await res.json()) as {
      schemaVersion: string;
      profile: { links: { html: string; json: string } };
      agentBrief: {
        strongestWork: { title: string; pageUrl: string };
        recentVelocity: { activeSourceTypes: string[] };
      };
      trustGraph: { loggedByMcp: number; vouchedByPerson: number };
      interfaces: { builderMcp: { package: string } };
      projects: Array<{
        pageUrl: string;
        evidence: Array<{ type: string; trust: string }>;
      }>;
      workLog: Array<{
        title: string;
        annotation: string | null;
        actor: string;
        trust: string;
        project: { title: string; pageUrl: string } | null;
      }>;
    };

    expect(res.status).toBe(200);
    expect(data.schemaVersion).toBe("2026-06-01");
    expect(data.profile.links).toEqual({
      html: "https://buffalo.test/b/jordan",
      json: "https://buffalo.test/b/jordan/json",
    });
    expect(data.agentBrief.strongestWork).toEqual({
      title: "RideMatch",
      pageUrl: "https://buffalo.test/b/jordan/ride-match",
      why: "Has inspectable live work or a source repository.",
      evidenceCount: 9,
    });
    expect(data.agentBrief.recentVelocity.activeSourceTypes).toEqual(["mcp"]);
    expect(data.trustGraph.loggedByMcp).toBe(1);
    expect(data.trustGraph.vouchedByPerson).toBe(1);
    expect(data.interfaces.builderMcp.package).toBe("buffalo-projects-mcp");
    expect(data.projects[0]?.pageUrl).toBe(
      "https://buffalo.test/b/jordan/ride-match",
    );
    expect(data.projects[0]?.evidence.map((item) => item.type)).toEqual([
      "live_artifact",
      "source_repository",
      "supporting_link",
      "vouch",
      "work_log",
    ]);
    expect(data.workLog[0]).toMatchObject({
      title: "Shipped dispatch queue",
      annotation: "Reduced pairing latency.",
      actor: "logged by AI co-pilot",
      trust: "logged_by_mcp",
      project: {
        title: "RideMatch",
        pageUrl: "https://buffalo.test/b/jordan/ride-match",
      },
    });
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
    // The converged read-model returns the timeline newest-first by
    // occurredAt (so folded milestones interleave chronologically). The
    // builder-level manual entry (May 3, no github data) sorts ahead of the
    // public commit (May 1); the private-project commit is scope-filtered out.
    expect(publicData.workLog.map((entry) => entry.github?.message)).toEqual([
      undefined,
      "public commit",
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
    // Newest-first by occurredAt (converged read-model): builder-level manual
    // (May 3, no github) → private/secret commit (May 2) → public commit
    // (May 1). All three are visible here because the private token unlocks
    // the private project.
    expect(privateData.workLog.map((entry) => entry.github?.message)).toEqual([
      undefined,
      "secret commit",
      "public commit",
    ]);
    expect(privateData.vouches.map((vouch) => vouch.text)).toEqual([
      "Saw the public project.",
      "Saw the private project.",
      "Saw the builder work.",
    ]);
    expect(privateData.vouchCount).toBe(3);
  });
});
