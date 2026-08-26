import { describe, expect, it, vi, beforeEach } from "vitest";

const { mockWhere, mockLimit, mockGet, mockCollection, mockDoc } = vi.hoisted(() => {
  const mockWhere = vi.fn().mockReturnThis();
  const mockLimit = vi.fn().mockReturnThis();
  const mockGet = vi.fn();
  const mockDoc = {
    set: vi.fn(),
    delete: vi.fn(),
  };
  const mockCollection = vi.fn().mockReturnValue({
    where: mockWhere,
    limit: mockLimit,
    get: mockGet,
    doc: vi.fn().mockReturnValue(mockDoc),
  });
  return { mockWhere, mockLimit, mockGet, mockCollection, mockDoc };
});

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: mockCollection,
  },
}));

vi.mock("@/services/domainService", () => ({
  getBuilder: vi.fn(),
  getBuilderProjects: vi.fn(),
  getVouchesForBuilder: vi.fn(),
}));

vi.mock("@/services/openaiClient", () => ({
  MODELS: { FAST: "gpt-test" },
  createMessage: vi.fn(),
  extractJson: vi.fn((content: string) => JSON.parse(content)),
}));

import {
  buildBuilderSearchIndexDoc,
  parseDiscoveryQueryHeuristic,
  safeReindexBuilderForDiscovery,
  searchBuildersForDiscovery,
  getDiscoveryBuilderProfileByHandle,
} from "@/services/discoverySearchService";
import {
  getBuilder,
  getBuilderProjects,
  getVouchesForBuilder,
} from "@/services/domainService";
import type { Builder, Project } from "@/types/domain";
import type { BuilderSearchIndexDoc } from "@/services/discoverySearchService";

function makeIndexedBuilder(
  overrides: Partial<BuilderSearchIndexDoc> = {},
): BuilderSearchIndexDoc {
  return {
    builderId: "builder-1",
    handle: "jane",
    name: "Jane",
    oneLiner: "Builder",
    avatarUrl: null,
    school: "University at Buffalo",
    schoolSlug: "ub",
    region: "wny",
    major: "Computer Science",
    graduationYear: 2027,
    location: "Buffalo",
    skills: ["react", "typescript"],
    targetRoles: ["founder"],
    projectStages: ["launched"],
    evidenceTypes: ["github", "liveDemo", "vouch"],
    discoveryEnabled: true,
    allowedOrgTypes: ["accelerator"],
    searchableFields: {
      skills: true,
      school: true,
      location: true,
      graduationYear: true,
      metrics: false,
    },
    projectCount: 2,
    publicProjectCount: 2,
    vouchCount: 3,
    proofDensityScore: 50,
    searchableText: "jane react github buffalo",
    projects: [],
    lastActiveAt: new Date("2026-08-20"),
    updatedAt: new Date("2026-08-20"),
    ...overrides,
  };
}

describe("discoverySearchService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockWhere.mockReturnThis();
    mockLimit.mockReturnThis();
    mockDoc.set.mockResolvedValue(undefined);
    mockDoc.delete.mockResolvedValue(undefined);
  });

  it("builds a consent-aware search index document", () => {
    const builder = {
      uid: "builder-1",
      handle: "jane",
      name: "Jane",
      email: "jane@example.com",
      track: "builder",
      role: "builder",
      mode: "solo",
      tags: ["React"],
      targetRoles: ["Founder"],
      privacy: "public",
      discovery: {
        enabled: true,
        allowedOrgTypes: ["accelerator"],
        searchableFields: {
          skills: true,
          school: false,
          location: true,
          graduationYear: true,
          metrics: false,
        },
      },
      createdAt: new Date(),
      lastActiveAt: new Date(),
    } satisfies Builder;
    const projects = [
      {
        id: "project-1",
        builderId: "builder-1",
        title: "AI launch tool",
        description: "A shipped product for founders.",
        privacy: "public",
        stage: "launching",
        primarySkills: ["AI", "TypeScript"],
        githubRepoUrl: "https://github.com/acme/tool",
        projectUrl: "https://example.com",
        order: 0,
        createdAt: new Date(),
        lastActiveAt: new Date(),
      },
    ] satisfies Project[];

    const doc = buildBuilderSearchIndexDoc(builder, projects, []);

    expect(doc.discoveryEnabled).toBe(true);
    expect(doc.allowedOrgTypes).toEqual(["accelerator"]);
    expect(doc.school).toBeNull();
    expect(doc.skills).toEqual(["react", "founder", "ai", "typescript"]);
    expect(doc.projectStages).toEqual(["launched"]);
    expect(doc.evidenceTypes).toEqual(["github", "liveDemo"]);
  });

  it("parses common natural language filters without AI", () => {
    const filters = parseDiscoveryQueryHeuristic(
      "CS students graduating 2027 who've shipped a product with real users and GitHub",
    );

    expect(filters.graduationYear).toBe(2027);
    expect(filters.skills).toContain("computer science");
    expect(filters.projectStage).toContain("launched");
    expect(filters.evidenceTypes).toEqual(["github", "users"]);
  });

  it("parses minimum counts, location, demos, and duplicate evidence terms", () => {
    const filters = parseDiscoveryQueryHeuristic(
      "at least 3 vouches and at least 2 projects in Buffalo with a live demo, sales, and references",
    );

    expect(filters).toMatchObject({
      minVouches: 3,
      minProjects: 2,
      location: "buffalo",
      hasLiveDemo: true,
      evidenceTypes: ["vouch", "revenue", "liveDemo"],
    });
  });

  it("indexes only public projects and respects field-level discovery consent", () => {
    const builder = {
      uid: "builder-1",
      handle: "jane",
      name: "Jane",
      email: "jane@example.com",
      track: "builder",
      role: "builder",
      mode: "solo",
      tags: ["React"],
      targetRoles: ["Founder"],
      schoolName: "University at Buffalo",
      location: { city: "Buffalo", region: "wny" },
      privacy: "public",
      discovery: {
        enabled: true,
        allowedOrgTypes: ["recruiter"],
        searchableFields: {
          skills: false,
          school: false,
          location: false,
          graduationYear: false,
          metrics: false,
        },
      },
      createdAt: new Date(),
      lastActiveAt: new Date(),
    } satisfies Builder;
    const projects = [
      {
        id: "public-project",
        builderId: "builder-1",
        title: "Public",
        description: "Visible project",
        privacy: "public",
        projectUrlStatus: "live",
        metricLabel: "Users",
        metricValue: "100",
        order: 0,
        createdAt: new Date(),
        lastActiveAt: new Date(),
      },
      {
        id: "private-project",
        builderId: "builder-1",
        title: "Private",
        description: "Must not enter the index",
        privacy: "private",
        order: 1,
        createdAt: new Date(),
        lastActiveAt: new Date(),
      },
    ] satisfies Project[];

    const doc = buildBuilderSearchIndexDoc(builder, projects, []);

    expect(doc.publicProjectCount).toBe(1);
    expect(doc.projects.map((project) => project.id)).toEqual([
      "public-project",
    ]);
    expect(doc.skills).toEqual([]);
    expect(doc.school).toBeNull();
    expect(doc.location).toBeNull();
    expect(doc.graduationYear).toBeNull();
  });

  it("searches indexed builders by org consent and proof density", async () => {
    mockGet.mockResolvedValue({
      docs: [
        {
          id: "builder-1",
          data: () => ({
            builderId: "builder-1",
            handle: "jane",
            name: "Jane",
            skills: ["react", "typescript"],
            projectStages: ["launched"],
            evidenceTypes: ["github", "vouch"],
            discoveryEnabled: true,
            allowedOrgTypes: ["accelerator"],
            searchableFields: {
              skills: true,
              school: true,
              location: true,
              graduationYear: true,
              metrics: false,
            },
            publicProjectCount: 2,
            projectCount: 2,
            vouchCount: 3,
            proofDensityScore: 50,
            searchableText: "jane react github",
            projects: [],
          }),
        },
      ],
    });

    const result = await searchBuildersForDiscovery({
      query: "react github",
      orgType: "accelerator",
      skills: ["react"],
      evidenceTypes: ["github"],
      limit: 5,
    });

    expect(mockCollection).toHaveBeenCalledWith("builderSearchIndex");
    expect(mockWhere).toHaveBeenCalledWith("discoveryEnabled", "==", true);
    expect(mockWhere).toHaveBeenCalledWith(
      "allowedOrgTypes",
      "array-contains",
      "accelerator",
    );
    expect(result.total).toBe(1);
    expect(result.builders[0]?.handle).toBe("jane");
    expect(result.builders[0]?.matchReasons).toContain(
      "Matched skills from projects and profile",
    );
  });

  it("combines filters, ranks by proof density, and paginates results", async () => {
    mockGet.mockResolvedValue({
      docs: [
        { id: "builder-1", data: () => makeIndexedBuilder({ proofDensityScore: 80 }) },
        {
          id: "builder-2",
          data: () =>
            makeIndexedBuilder({
              builderId: "builder-2",
              handle: "sam",
              name: "Sam",
              proofDensityScore: 60,
              vouchCount: 4,
            }),
        },
        {
          id: "builder-3",
          data: () =>
            makeIndexedBuilder({
              builderId: "builder-3",
              handle: "alex",
              region: "other",
              proofDensityScore: 100,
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
      minVouches: 3,
      minProjects: 2,
      hasLiveDemo: true,
      limit: 1,
      offset: 1,
    });

    expect(result.total).toBe(2);
    expect(result.builders).toHaveLength(1);
    expect(result.builders[0]?.handle).toBe("sam");
    expect(result.builders[0]?.matchReasons).toEqual([
      "Matched skills from projects and profile",
      "Graduates 2027",
      "Has projects at the requested stage",
      "Has requested evidence signals",
    ]);
    expect(mockLimit).toHaveBeenCalledWith(300);
  });

  it("skips malformed indexed documents instead of throwing", async () => {
    mockGet.mockResolvedValue({
      docs: [
        {
          id: "malformed",
          data: () => ({ handle: "broken", name: "Broken", skills: null }),
        },
        { id: "valid", data: () => makeIndexedBuilder({ builderId: "valid" }) },
      ],
    });

    const result = await searchBuildersForDiscovery({});

    expect(result.total).toBe(1);
    expect(result.builders[0]?.id).toBe("valid");
  });

  it("returns a consented profile and rejects empty or malformed profiles", async () => {
    await expect(getDiscoveryBuilderProfileByHandle("   ")).resolves.toBeNull();

    mockGet.mockResolvedValueOnce({
      empty: false,
      docs: [{ id: "broken", data: () => ({ handle: "broken" }) }],
    });
    await expect(getDiscoveryBuilderProfileByHandle("broken")).resolves.toBeNull();

    mockGet.mockResolvedValueOnce({
      empty: false,
      docs: [{ id: "builder-1", data: () => makeIndexedBuilder() }],
    });
    await expect(
      getDiscoveryBuilderProfileByHandle(" Jane ", "accelerator"),
    ).resolves.toMatchObject({ id: "builder-1", handle: "jane" });
  });

  it("deletes an index for a missing builder", async () => {
    vi.mocked(getBuilder).mockResolvedValueOnce(null);

    await expect(safeReindexBuilderForDiscovery("missing")).resolves.toBeUndefined();

    expect(mockDoc.delete).toHaveBeenCalledTimes(1);
    expect(getBuilderProjects).not.toHaveBeenCalled();
  });

  it("writes a rebuilt index and tolerates database failures", async () => {
    const builder = {
      uid: "builder-1",
      handle: "jane",
      name: "Jane",
      email: "jane@example.com",
      track: "builder",
      role: "builder",
      mode: "solo",
      tags: [],
      targetRoles: [],
      privacy: "public",
      createdAt: new Date(),
      lastActiveAt: new Date(),
    } satisfies Builder;
    vi.mocked(getBuilder).mockResolvedValue(builder);
    vi.mocked(getBuilderProjects).mockResolvedValue([]);
    vi.mocked(getVouchesForBuilder).mockResolvedValue([]);

    await expect(safeReindexBuilderForDiscovery("builder-1")).resolves.toBeUndefined();
    expect(mockDoc.set).toHaveBeenCalledWith(
      expect.objectContaining({ builderId: "builder-1" }),
      { merge: true },
    );

    mockDoc.set.mockRejectedValueOnce(new Error("Firestore unavailable"));
    await expect(safeReindexBuilderForDiscovery("builder-1")).resolves.toBeUndefined();
  });
});
