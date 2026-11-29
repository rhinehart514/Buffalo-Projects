import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockWhere, mockLimit, mockGet, mockCollection } = vi.hoisted(() => {
  const mockWhere = vi.fn().mockReturnThis();
  const mockLimit = vi.fn().mockReturnThis();
  const mockGet = vi.fn();
  const mockCollection = vi.fn().mockReturnValue({
    where: mockWhere,
    limit: mockLimit,
    get: mockGet,
  });
  return { mockWhere, mockLimit, mockGet, mockCollection };
});

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: { collection: mockCollection },
}));

vi.mock("@/builders/service", () => ({
  getBuilderByHandle: vi.fn(),
}));

vi.mock("@/projects/repository", () => ({
  getBuilderProjects: vi.fn(),
  isProjectVisibleOnBuilderPage: vi.fn(
    (project: { ownerPageHidden?: string[] }, builderId: string) =>
      !(project.ownerPageHidden ?? []).includes(builderId),
  ),
}));

vi.mock("@/vouches/vouchService", () => ({
  getVouchesForBuilder: vi.fn(),
}));

vi.mock("@/utils/logger", () => ({
  logger: { warn: vi.fn() },
}));

import { getBuilderProjects } from "@/projects/repository";
import { getBuilderByHandle } from "@/builders/service";
import { getVouchesForBuilder } from "@/vouches/vouchService";
import {
  getDiscoveryBuilderProfileByHandle,
  parseDiscoveryQuery,
  parseDiscoveryQueryHeuristic,
  searchBuildersForDiscovery,
} from "@/discovery/discoverySearchService";
import { fakeJevAnswers } from "@/test/fakeJevAnswers";

/** Answers keyed by a phrase that appears in the question, not its key. */
function answerWhere(phrases: Record<string, number | string>) {
  return fakeJevAnswers((request) =>
    Object.fromEntries(
      Object.entries(request.questions).flatMap(([key, question]) => {
        const text = JSON.stringify(question.instructions);
        const match = Object.entries(phrases).find(
          ([phrase]) => key === phrase || text.includes(phrase),
        );
        return match ? [[key, match[1]]] : [];
      }),
    ),
  );
}

function currentBuilder(id: string, overrides: Record<string, unknown> = {}) {
  return {
    uid: id,
    handle: id === "builder-2" ? "sam" : "jane",
    name: id === "builder-2" ? "Sam" : "Jane",
    oneLiner: "Building useful things",
    bio: "Public builder profile",
    avatarUrl: null,
    school: "ub",
    schoolName: "University at Buffalo",
    major: "Computer Science",
    gradYear: 2027,
    location: { city: "Buffalo", region: "wny" },
    tags: ["React"],
    targetRoles: ["Founder"],
    aiTools: [],
    discovery: {
      enabled: true,
      allowedOrgTypes: ["accelerator"],
      searchableFields: {
        skills: true,
        school: true,
        location: true,
        graduationYear: true,
        metrics: true,
      },
    },
    ...overrides,
  };
}

function currentProjects(builderId: string) {
  return [
    {
      id: `${builderId}-project-1`,
      builderId,
      title: "Public launch tool",
      description: "A shipped product for founders.",
      privacy: "public",
      stage: "launching",
      primarySkills: ["TypeScript"],
      githubRepoUrl: "https://github.com/acme/tool",
      projectUrl: "https://example.com",
      metricLabel: "Users",
      metricValue: "100",
    },
    {
      id: `${builderId}-project-2`,
      builderId,
      title: "Second public project",
      description: "Another public Project.",
      privacy: "public",
      stage: "building",
      primarySkills: ["React"],
    },
  ];
}

function currentVouches(builderId: string) {
  return [1, 2, 3].map((n) => ({ id: `${builderId}-vouch-${n}` }));
}

describe("discoverySearchService compatibility boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockWhere.mockReturnThis();
    mockLimit.mockReturnThis();
    vi.mocked(getBuilderProjects).mockImplementation(
      async (id) => currentProjects(id) as never,
    );
    vi.mocked(getVouchesForBuilder).mockImplementation(
      async (id) => currentVouches(id) as never,
    );
  });

  it("parses common natural language filters without AI", () => {
    const filters = parseDiscoveryQueryHeuristic(
      "CS students graduating 2027 who've shipped a product with real users and GitHub",
    );

    expect(filters.graduationYear).toBe(2027);
    expect(filters.skills).toContain("computer science");
    expect(filters.projectStage).toContain("live");
    expect(filters.evidenceTypes).toEqual(["github", "users"]);
  });

  it("parses minimum counts, location, demos, and evidence terms", () => {
    const parsed = parseDiscoveryQueryHeuristic(
      "at least 3 vouches and at least 2 projects in Buffalo with a live demo, sales, and references",
    );
    expect(parsed).not.toHaveProperty("minVouches");
    expect(parsed).toMatchObject({
      minProjects: 2,
      location: "buffalo",
      hasLiveDemo: true,
      evidenceTypes: ["vouch", "revenue", "liveDemo"],
    });
  });

  it("lets Jev decide typed filters while code keeps numbers and places", async () => {
    const run = answerWhere({
      "with react skills": 0.92,
      "with frontend skills": 0.9,
      "projects live": 0.95,
      "real users": 0.9,
      school: "ub",
    });

    const filters = await parseDiscoveryQuery(
      "UB students building web interfaces graduating 2027 with at least 2 vouches, shipped with users",
      run,
    );

    expect(filters).toMatchObject({
      skills: ["frontend", "react"],
      projectStage: ["live"],
      evidenceTypes: ["users"],
      school: "University at Buffalo",
      graduationYear: 2027,
    });
    // Testimony never filters or ranks people.
    expect(filters).not.toHaveProperty("minVouches");
    const request = vi.mocked(run).mock.calls[0]![0];
    expect(request.state).toContain("UB students");
  });

  it("drops a parser keyword Jev confidently rejects", async () => {
    const run = answerWhere({ "a live demo": 0.05, "with design skills": 0.9 });

    const filters = await parseDiscoveryQuery(
      "designers who have lived in Buffalo",
      run,
    );

    // "lived" trips the keyword parser's live-demo rule; Jev rejects it.
    expect(
      parseDiscoveryQueryHeuristic("designers who have lived in Buffalo"),
    ).toMatchObject({ hasLiveDemo: true });
    expect(filters.hasLiveDemo).toBeUndefined();
    expect(filters.evidenceTypes).toBeUndefined();
    expect(filters.skills).toEqual(["design"]);
    expect(filters.location).toBe("buffalo");
  });

  it("keeps the parser's reading without Jev or when Jev fails", async () => {
    const query = "react builders graduating 2026";
    const failing = fakeJevAnswers(() => {
      throw new Error("down");
    });

    await expect(parseDiscoveryQuery(query, null)).resolves.toEqual(
      parseDiscoveryQueryHeuristic(query),
    );
    await expect(parseDiscoveryQuery(query, failing)).resolves.toEqual(
      parseDiscoveryQueryHeuristic(query),
    );
  });

  it("queries current consent and projects only current public data", async () => {
    mockGet.mockResolvedValue({
      docs: [
        {
          id: "builder-1",
          data: () => ({
            ...currentBuilder("builder-1"),
            stalePrivateData: true,
          }),
        },
      ],
    });
    vi.mocked(getBuilderProjects).mockResolvedValue([
      ...currentProjects("builder-1"),
      {
        id: "private-project",
        builderId: "builder-1",
        title: "Private Project",
        description: "Must not be projected",
        privacy: "private",
      },
      {
        id: "link-project",
        builderId: "builder-1",
        title: "Link Project",
        description: "Must not be projected",
        privacy: "link",
      },
      {
        id: "owner-hidden-project",
        builderId: "builder-1",
        title: "Owner-hidden Project",
        description: "Must not be projected",
        privacy: "public",
        ownerPageHidden: ["builder-1"],
      },
    ] as never);
    vi.mocked(getVouchesForBuilder).mockResolvedValue([
      { id: "builder-vouch" },
      { id: "public-vouch", projectId: "builder-1-project-1" },
      { id: "private-vouch", projectId: "private-project" },
      { id: "link-vouch", projectId: "link-project" },
      { id: "hidden-vouch", projectId: "owner-hidden-project" },
    ] as never);

    const result = await searchBuildersForDiscovery({
      orgType: "accelerator",
      skills: ["react"],
      evidenceTypes: ["github"],
    });

    expect(mockCollection).toHaveBeenCalledWith("builders");
    expect(mockWhere).toHaveBeenCalledWith("discovery.enabled", "==", true);
    expect(mockWhere).toHaveBeenCalledWith(
      "discovery.allowedOrgTypes",
      "array-contains",
      "accelerator",
    );
    expect(result.total).toBe(1);
    expect(result.builders[0]?.projects).toHaveLength(2);
    // Testimony is a kind of evidence an organization can filter to, never a tally.
    expect(result.builders[0]).not.toHaveProperty("vouchCount");
    expect(result.builders[0]?.evidenceTypes).toContain("vouch");
    expect(JSON.stringify(result)).not.toContain("Private Project");
    expect(JSON.stringify(result)).not.toContain("Link Project");
    expect(JSON.stringify(result)).not.toContain("Owner-hidden Project");
    expect(JSON.stringify(result)).not.toContain("stalePrivateData");
  });

  it("fails closed when current consent is removed or a field is hidden", async () => {
    mockGet.mockResolvedValue({
      docs: [
        {
          id: "opted-out",
          data: () =>
            currentBuilder("opted-out", {
              discovery: {
                ...currentBuilder("opted-out").discovery,
                enabled: false,
              },
            }),
        },
        {
          id: "field-limited",
          data: () =>
            currentBuilder("field-limited", {
              handle: "limited",
              discovery: {
                ...currentBuilder("field-limited").discovery,
                searchableFields: {
                  skills: false,
                  school: false,
                  location: false,
                  graduationYear: false,
                  metrics: false,
                },
              },
            }),
        },
      ],
    });

    const result = await searchBuildersForDiscovery({
      orgType: "accelerator",
    });

    expect(result.total).toBe(1);
    expect(result.builders[0]).toMatchObject({
      handle: "limited",
      school: null,
      region: null,
      location: null,
      graduationYear: null,
      skills: [],
    });
    expect(result.builders[0]?.evidenceTypes).not.toContain("users");

    const locationFiltered = await searchBuildersForDiscovery({
      orgType: "accelerator",
      region: "wny",
    });
    expect(locationFiltered.total).toBe(0);
  });

  it.each(["suspended", "deleted", "disabled"])(
    "excludes an explicitly %s Builder even when discovery consent remains enabled",
    async (status) => {
      mockGet.mockResolvedValue({
        docs: [
          {
            id: "revoked-builder",
            data: () => currentBuilder("revoked-builder", { status }),
          },
        ],
      });

      await expect(
        searchBuildersForDiscovery({ orgType: "accelerator" }),
      ).resolves.toMatchObject({ total: 0, builders: [] });
      expect(getBuilderProjects).not.toHaveBeenCalled();
      expect(getVouchesForBuilder).not.toHaveBeenCalled();
    },
  );

  it("filters current data, uses deterministic ordering, and paginates", async () => {
    mockGet.mockResolvedValue({
      docs: [
        { id: "builder-2", data: () => currentBuilder("builder-2") },
        { id: "builder-1", data: () => currentBuilder("builder-1") },
        {
          id: "elsewhere",
          data: () =>
            currentBuilder("elsewhere", {
              handle: "alex",
              location: { city: "Albany", region: "other" },
            }),
        },
      ],
    });

    const result = await searchBuildersForDiscovery({
      orgType: "accelerator",
      skills: ["react"],
      graduationYear: 2027,
      location: "buffalo",
      school: "buffalo",
      schoolSlug: "ub",
      region: "wny",
      projectStage: ["launched"],
      evidenceTypes: ["github"],
      minProjects: 2,
      hasLiveDemo: true,
      limit: 1,
      offset: 1,
    });

    expect(result.total).toBe(2);
    expect(result.builders).toHaveLength(1);
    expect(result.builders[0]?.handle).toBe("sam");
    expect(mockLimit).toHaveBeenCalledWith(300);
  });

  it("returns only a profile matching the builder's current handle and consent", async () => {
    await expect(getDiscoveryBuilderProfileByHandle("   ")).resolves.toBeNull();

    vi.mocked(getBuilderByHandle).mockResolvedValueOnce(
      currentBuilder("builder-1") as never,
    );
    await expect(
      getDiscoveryBuilderProfileByHandle(" Jane ", "accelerator"),
    ).resolves.toMatchObject({
      builderId: "builder-1",
      profile: { handle: "jane" },
    });
    expect(getBuilderByHandle).toHaveBeenCalledWith("jane", {
      includePrivate: true,
    });

    vi.mocked(getBuilderByHandle).mockResolvedValueOnce(
      currentBuilder("builder-1", { handle: "renamed" }) as never,
    );
    await expect(
      getDiscoveryBuilderProfileByHandle("jane", "accelerator"),
    ).resolves.toBeNull();
  });
});
