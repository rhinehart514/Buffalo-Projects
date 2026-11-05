import { describe, expect, it } from "vitest";

import {
  toPublicClientBuilder,
  toPublicClientGithubActivity,
  toPublicClientProject,
  toPublicClientProjects,
  toPublicClientVouches,
  toPublicClientWorkEntries,
} from "@/composition/publicBuilderProjection";

describe("public builder page client serialization", () => {
  it("keeps only deliberate builder and nested GitHub fields", () => {
    const builder = toPublicClientBuilder({
      uid: "builder-1",
      handle: "jordan",
      name: "Jordan Builder",
      email: "jordan@example.com",
      shareToken: "profile-secret",
      discovery: {
        enabled: true,
        allowedOrgTypes: ["recruiter"],
        searchableFields: {
          skills: true,
          school: true,
          location: true,
          graduationYear: true,
          metrics: true,
        },
      },
      matchSignals: {
        stuckOn: "private blocker",
        wantToLearnNext: "private learning goal",
        currentBuild: "private build",
        skillLevel: "new",
      },
      cachedStandoutScore: 99,
      githubStats: {
        commitActivity: [1],
        languages: { TypeScript: 1 },
        totalStars: 2,
        totalForks: 3,
        repoCount: 1,
        topRepos: [
          {
            name: "public-repo",
            url: "https://github.com/jordan/public-repo",
            stars: 2,
            forks: 3,
            language: "TypeScript",
            description: "Public",
            updatedAt: "2026-05-01T12:00:00.000Z",
            privateScore: 100,
          },
        ],
        recentCommits: [
          {
            message: "Ship",
            date: "2026-05-01T12:00:00.000Z",
            repo: "public-repo",
            sha: "abc123",
            matchingScore: 100,
          },
        ],
        releases: [],
        syncedAt: "2026-05-01T12:00:00.000Z",
        discoveryScore: 100,
      },
      createdAt: new Date("2026-05-01T12:00:00.000Z"),
      tags: [],
      track: "builder",
      role: "builder",
      mode: "solo",
      privacy: "public",
    } as any);

    const projects = toPublicClientProjects([
      {
        id: "project-1",
        builderId: "builder-1",
        title: "Private Demo",
        description: "A deliberate public description.",
        privacy: "link",
        shareToken: "project-secret",
        collaborators: [
          {
            builderId: "collaborator-1",
            role: "editor",
            joinedAt: new Date("2026-05-02T12:00:00.000Z"),
            invitedBy: "builder-1",
          },
        ],
        collaboratorIds: ["collaborator-1"],
        coOwnerIds: ["co-owner-1"],
        ownerContributions: { "builder-1": "private contribution" },
        ownerPageHidden: ["builder-1"],
        pageConfig: {
          showMetrics: true,
          showActivity: true,
          showCanvas: true,
          featuredMilestoneIds: [],
        },
        score: 100,
        matchingScore: 100,
        discoveryMetadata: { private: true },
        order: 0,
        createdAt: new Date("2026-05-02T12:00:00.000Z"),
        lastActiveAt: new Date("2026-05-03T12:00:00.000Z"),
      },
    ] as any);

    const vouches = toPublicClientVouches([
      {
        id: "vouch-1",
        builderId: "builder-1",
        projectId: "project-1",
        authorName: "Casey",
        token: "vouch-secret",
        createdAt: new Date("2026-05-03T12:00:00.000Z"),
        completedAt: new Date("2026-05-03T12:00:00.000Z"),
      },
    ] as any);

    expect(builder).not.toHaveProperty("email");
    expect(builder).not.toHaveProperty("uid");
    expect(builder).not.toHaveProperty("shareToken");
    expect(builder).not.toHaveProperty("discovery");
    expect(builder).not.toHaveProperty("matchSignals");
    expect(builder).not.toHaveProperty("cachedStandoutScore");
    expect(builder.githubStats).not.toHaveProperty("discoveryScore");
    expect(projects[0]).not.toHaveProperty("shareToken");
    expect(projects[0]).not.toHaveProperty("builderId");
    expect(projects[0]).not.toHaveProperty("collaborators");
    expect(projects[0]).not.toHaveProperty("collaboratorIds");
    expect(projects[0]).not.toHaveProperty("coOwnerIds");
    expect(projects[0]).not.toHaveProperty("ownerContributions");
    expect(projects[0]).not.toHaveProperty("ownerPageHidden");
    expect(projects[0]).not.toHaveProperty("pageConfig");
    expect(projects[0]).not.toHaveProperty("matchingScore");
    expect(projects[0]).not.toHaveProperty("discoveryMetadata");
    expect(projects[0]?.description).toBe("A deliberate public description.");
    expect(projects[0]?.lastActiveAt).toBe("2026-05-03T12:00:00.000Z");
    expect(projects[0]?.order).toBe(0);
    expect(vouches[0]).not.toHaveProperty("builderId");
    expect(vouches[0]).not.toHaveProperty("token");

    const serializedPayload = JSON.stringify({ builder, projects, vouches });
    expect(serializedPayload).not.toContain("jordan@example.com");
    expect(serializedPayload).not.toContain("profile-secret");
    expect(serializedPayload).not.toContain("project-secret");
    expect(serializedPayload).not.toContain("vouch-secret");
    expect(serializedPayload).not.toContain("private contribution");
    expect(serializedPayload).not.toContain("collaborator-1");
    expect(serializedPayload).not.toContain("discoveryScore");
    expect(vouches[0]?.completedAt).toBe("2026-05-03T12:00:00.000Z");
  });

  it("allowlists public project-detail work and GitHub activity DTOs", () => {
    const project = toPublicClientProject({
      id: "project-1",
      builderId: "builder-1",
      title: "Public Project",
      description: "A public description.",
      privacy: "public",
      collaborators: [],
      collaboratorIds: ["private-collaborator"],
      ownerContributions: { "builder-1": "private owner note" },
      shareToken: "private-project-token",
      futurePrivateSentinel: {
        secret: "a newly added private field must never cross this boundary",
      },
      order: 0,
      createdAt: new Date("2026-05-01T12:00:00.000Z"),
      lastActiveAt: new Date("2026-05-01T12:00:00.000Z"),
    } as any);
    const workEntries = toPublicClientWorkEntries([
      {
        id: "entry-1",
        builderId: "builder-1",
        projectId: "project-1",
        source: "manual",
        title: "Public update",
        annotation: "A public annotation.",
        visibility: "public",
        dateKey: "2026-05-01",
        occurredAt: new Date("2026-05-01T12:00:00.000Z"),
        createdAt: new Date("2026-05-01T12:00:00.000Z"),
        extractionConfidence: "high",
      },
    ] as any);
    const githubActivity = toPublicClientGithubActivity({
      commits: [
        {
          message: "Public commit",
          date: "2026-05-01T12:00:00.000Z",
          repo: "public-repo",
          sha: "abc123",
          privateScore: 99,
        },
      ] as any,
      releases: [],
      language: "TypeScript",
    });

    expect(project).not.toHaveProperty("builderId");
    expect(project).not.toHaveProperty("collaboratorIds");
    expect(project).not.toHaveProperty("ownerContributions");
    expect(project).not.toHaveProperty("shareToken");
    expect(project).not.toHaveProperty("futurePrivateSentinel");
    expect(Object.keys(project).sort()).toEqual(
      ["description", "id", "lastActiveAt", "order", "privacy", "title"].sort(),
    );
    expect(workEntries[0]).not.toHaveProperty("builderId");
    expect(githubActivity?.commits[0]).not.toHaveProperty("privateScore");
    expect(
      JSON.stringify({ project, workEntries, githubActivity }),
    ).not.toContain("private");
  });

  it("fails closed when a private project reaches the public serializer", () => {
    expect(() =>
      toPublicClientProject({
        id: "private-project",
        builderId: "builder-1",
        title: "Private Project",
        description: "This must not be projected.",
        privacy: "private",
        order: 0,
        createdAt: new Date("2026-05-01T12:00:00.000Z"),
        lastActiveAt: new Date("2026-05-01T12:00:00.000Z"),
      }),
    ).toThrow("Cannot serialize a private project for a public client.");
  });
});
