import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/discovery/discoverySearchService", () => ({
  filterVouchesToDiscoveryScope: vi.fn(
    (
      vouches: Array<{ projectId?: string }>,
      projects: Array<{ id: string }>,
    ) => {
      const projectIds = new Set(projects.map((project) => project.id));
      return vouches.filter(
        (vouch) => !vouch.projectId || projectIds.has(vouch.projectId),
      );
    },
  ),
  getDiscoveryBuilderProfileByHandle: vi.fn(),
  searchBuildersForDiscovery: vi.fn(),
}));

vi.mock("@/builders/service", () => ({
  getBuilder: vi.fn(),
}));

vi.mock("@/projects/repository", () => ({
  getBuilderProjects: vi.fn(),
  getProjectById: vi.fn(),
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

vi.mock("@/vouches/vouchService", () => ({
  getVouchesForBuilder: vi.fn(),
}));

vi.mock("@/projects/workEntries", () => ({
  getWorkEntries: vi.fn(),
}));

import {
  getDiscoveryBuilderProfileByHandle,
  searchBuildersForDiscovery,
} from "@/discovery/discoverySearchService";
import { getBuilderProjects, getProjectById } from "@/projects/repository";
import { getBuilder } from "@/builders/service";
import { getVouchesForBuilder } from "@/vouches/vouchService";
import { getWorkEntries } from "@/projects/workEntries";
import type { saveDiscoverySearch } from "@/discovery/discoverySavedSearchService";
import { callDiscoveryMcpTool } from "@/discovery/discoveryMcpService";

const saveSearch = vi.fn<typeof saveDiscoverySearch>();

const identity = {
  orgId: "org-1",
  org: {
    id: "org-1",
    name: "Acme",
    type: "accelerator" as const,
    domain: "acme.com",
    verified: true,
    apiKeyPrefix: "bd_live_abc",
    mcpEnabled: true,
    plan: "free" as const,
    queryCount: 0,
    queryLimit: 100,
    primaryContact: { email: "a@acme.com", name: "A" },
  },
};

const publicProject = {
  id: "project-1",
  builderId: "builder-1",
  slug: "launch-kit",
  title: "Launch Kit",
  description: "A public project.",
  privacy: "public" as const,
  stage: "building" as const,
  category: "software" as const,
  primarySkills: ["TypeScript"],
  proofStatements: ["Reduced setup time"],
  projectUrl: "https://example.com/launch-kit",
  githubRepoUrl: "https://github.com/acme/launch-kit",
  metricLabel: "users",
  metricValue: "42",
  order: 1,
  createdAt: new Date("2026-05-01"),
  lastActiveAt: new Date("2026-05-02"),
  shareToken: "project-secret",
  collaboratorIds: ["collaborator-1"],
  coOwnerIds: ["co-owner-1"],
  ownerContributions: { "co-owner-1": "Design" },
  ownerPageHidden: [],
  futurePrivateSentinel: {
    secret: "new private fields must not inherit into discovery responses",
  },
} as const;

describe("discovery MCP project responses", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keeps saved searches inside the authenticated organization", async () => {
    saveSearch.mockResolvedValue({
      id: "search-1",
      name: "React founders",
      filters: { skills: ["React"] },
      createdAt: "2026-09-11T00:00:00.000Z",
      updatedAt: "2026-09-11T00:00:00.000Z",
    });

    const result = await callDiscoveryMcpTool(
      identity,
      "save_builder_search",
      {
        name: "React founders",
        filters: { skills: ["React"] },
      },
      { save: saveSearch },
    );

    expect(saveSearch).toHaveBeenCalledWith("org-1", {
      name: "React founders",
      filters: { skills: ["React"] },
    });
    expect(result).toMatchObject({ savedSearch: { id: "search-1" } });
  });

  it("does not inherit recruiter consent for an unclassified organization", async () => {
    await expect(
      callDiscoveryMcpTool(
        {
          ...identity,
          org: { ...identity.org, type: "other" },
        },
        "search_builders",
        {},
      ),
    ).rejects.toThrow(
      "Organization type is not supported by this Discovery endpoint.",
    );
  });

  it("uses public handles without returning Firebase builder UIDs", async () => {
    vi.mocked(searchBuildersForDiscovery).mockResolvedValue({
      total: 1,
      builders: [
        {
          id: "FIREBASE_UID_SENTINEL",
          handle: "alice",
          name: "Alice",
          skills: [],
          projectCount: 0,
          projects: [],
          matchReasons: [],
        },
      ],
      parsedFilters: {},
    } as never);

    const result = await callDiscoveryMcpTool(identity, "search_builders", {});

    expect(result).toMatchObject({
      builders: [{ handle: "alice", name: "Alice" }],
    });
    expect(JSON.stringify(result)).not.toContain("FIREBASE_UID_SENTINEL");
  });

  it("returns only the consented discovery projection for a builder", async () => {
    vi.mocked(getDiscoveryBuilderProfileByHandle).mockResolvedValue({
      builderId: "builder-1",
      profile: {
        handle: "alice",
        name: "Alice",
        oneLiner: "Consented summary",
        school: null,
        graduationYear: null,
        location: null,
        skills: [],
      },
    } as never);
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "builder-1",
      bio: "Private long bio",
      major: "Private major",
    } as never);
    vi.mocked(getBuilderProjects).mockResolvedValue([
      publicProject,
      {
        ...publicProject,
        id: "private-project",
        title: "Private Project",
        privacy: "private",
      },
      {
        ...publicProject,
        id: "link-project",
        title: "Link Project",
        privacy: "link",
      },
      {
        ...publicProject,
        id: "owner-hidden-project",
        title: "Owner-hidden Project",
        ownerPageHidden: ["builder-1"],
      },
    ] as never);
    vi.mocked(getVouchesForBuilder).mockResolvedValue([
      {
        id: "builder-vouch",
        relationship: "Builder-level relationship",
        contribution: "Builder-level contribution",
        outcome: "Builder-level outcome",
      },
      {
        id: "public-vouch",
        projectId: "project-1",
        relationship: "Public relationship",
        contribution: "Public contribution",
        outcome: "Public outcome",
      },
      {
        id: "private-vouch",
        projectId: "private-project",
        relationship: "PRIVATE_VOUCH_SENTINEL",
      },
      {
        id: "link-vouch",
        projectId: "link-project",
        relationship: "LINK_VOUCH_SENTINEL",
      },
      {
        id: "hidden-vouch",
        projectId: "owner-hidden-project",
        relationship: "HIDDEN_VOUCH_SENTINEL",
      },
    ] as never);

    const result = await callDiscoveryMcpTool(identity, "get_builder", {
      handle: "alice",
    });

    expect(result).toMatchObject({
      handle: "alice",
      bio: "Consented summary",
      school: null,
      location: null,
      skills: [],
    });
    expect(result).not.toHaveProperty("id");
    expect(result).not.toHaveProperty("major");
    expect(JSON.stringify(result)).not.toContain("Private long bio");
    expect(result).toMatchObject({
      projects: [{ id: "project-1" }],
      vouches: [
        { relationship: "Builder-level relationship", confirmed: false },
        { relationship: "Public relationship", confirmed: false },
      ],
    });
    // Testimony is listed, never tallied for an organization to sort by.
    expect(JSON.stringify(result)).not.toMatch(/"vouches":\d/u);
    expect(JSON.stringify(result)).not.toContain("PRIVATE_VOUCH_SENTINEL");
    expect(JSON.stringify(result)).not.toContain("LINK_VOUCH_SENTINEL");
    expect(JSON.stringify(result)).not.toContain("HIDDEN_VOUCH_SENTINEL");
    expect(getBuilder).not.toHaveBeenCalled();
  });

  it("returns an allowlisted project without storage or sharing fields", async () => {
    vi.mocked(getProjectById).mockResolvedValue(publicProject as never);
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "builder-1",
      handle: "alice",
    } as never);
    vi.mocked(getDiscoveryBuilderProfileByHandle).mockResolvedValue({
      builderId: "builder-1",
      profile: {
        handle: "alice",
        name: "Alice",
        oneLiner: "Building useful tools",
        school: "UB",
        graduationYear: 2026,
        location: "Buffalo",
        skills: ["TypeScript"],
      },
    } as never);
    vi.mocked(getWorkEntries).mockResolvedValue([] as never);
    vi.mocked(getVouchesForBuilder).mockResolvedValue([]);

    const result = await callDiscoveryMcpTool(identity, "get_project", {
      handle: "alice",
      projectId: "project-1",
    });

    expect(result).toMatchObject({
      id: "project-1",
      title: "Launch Kit",
      description: "A public project.",
      category: "software",
      skills: ["TypeScript"],
      proofStatements: ["Reduced setup time"],
      projectUrl: "https://example.com/launch-kit",
      githubRepoUrl: "https://github.com/acme/launch-kit",
    });
    // Its typed stage never shows; with no Grid there is no evidence.
    expect(result).not.toHaveProperty("stage");
    // Asks reach agents through the public ask tools, not this payload.
    expect(result).not.toHaveProperty("currentAsk");
    expect(result).not.toHaveProperty("builderId");
    expect(result).not.toHaveProperty("privacy");
    expect(result).not.toHaveProperty("shareToken");
    expect(result).not.toHaveProperty("collaboratorIds");
    expect(result).not.toHaveProperty("coOwnerIds");
    expect(result).not.toHaveProperty("ownerContributions");
    expect(result).not.toHaveProperty("ownerPageHidden");
    expect(result).not.toHaveProperty("futurePrivateSentinel");
    expect(getBuilder).not.toHaveBeenCalled();
    expect(JSON.stringify(result)).not.toContain(
      "new private fields must not inherit into discovery responses",
    );
  });

  it("leaves agent-drafted work out of project milestones", async () => {
    // SAFETY: get_project reads only the public Project fields present in this fixture.
    vi.mocked(getProjectById).mockResolvedValue(publicProject as never);
    // SAFETY: get_project reads only builderId and the handle/name from the consented profile.
    vi.mocked(getDiscoveryBuilderProfileByHandle).mockResolvedValue({
      builderId: "builder-1",
      profile: { handle: "alice", name: "Alice" },
    } as never);
    vi.mocked(getVouchesForBuilder).mockResolvedValue([]);
    // SAFETY: Milestones read only title, narrative, occurredAt, source, and agentDrafted.
    vi.mocked(getWorkEntries).mockResolvedValue([
      {
        title: "Kept",
        narrative: { shipped: "Shipped onboarding" },
        occurredAt: new Date("2026-10-01T00:00:00.000Z"),
        source: "manual",
      },
      {
        title: "Draft",
        narrative: { shipped: "AGENT_DRAFT_SENTINEL" },
        occurredAt: new Date("2026-10-02T00:00:00.000Z"),
        source: "agent",
        agentDrafted: true,
      },
    ] as never);

    const result = await callDiscoveryMcpTool(identity, "get_project", {
      handle: "alice",
      projectId: "project-1",
    });

    expect(result).toMatchObject({
      topMilestones: [{ title: "Shipped onboarding" }],
    });
    expect(JSON.stringify(result)).not.toContain("AGENT_DRAFT_SENTINEL");
    expect(JSON.stringify(result)).not.toContain("builder-1");
  });

  it("does not return a project hidden from the builder's public record", async () => {
    vi.mocked(getDiscoveryBuilderProfileByHandle).mockResolvedValue({
      builderId: "builder-1",
      profile: {
        handle: "alice",
        name: "Alice",
      },
    } as never);
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "builder-1",
      handle: "alice",
    } as never);
    vi.mocked(getProjectById).mockResolvedValue({
      ...publicProject,
      ownerPageHidden: ["builder-1"],
    } as never);

    await expect(
      callDiscoveryMcpTool(identity, "get_project", {
        builderId: "builder-1",
        projectId: "project-1",
      }),
    ).rejects.toThrow("Project not found or not public.");
  });
});
