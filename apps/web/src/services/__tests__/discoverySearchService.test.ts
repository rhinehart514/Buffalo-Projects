import { describe, expect, it, vi, beforeEach } from "vitest";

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
  adminDb: {
    collection: mockCollection,
  },
}));

vi.mock("@/services/acceleratorService", () => ({
  getBuilder: vi.fn(),
  getBuilderProjects: vi.fn(),
  getVouchesForBuilder: vi.fn(),
}));

vi.mock("@/services/anthropicClient", () => ({
  MODELS: { HAIKU: "claude-haiku-test" },
  createMessage: vi.fn(),
  extractJson: vi.fn((content: string) => JSON.parse(content)),
}));

import {
  buildBuilderSearchIndexDoc,
  parseDiscoveryQueryHeuristic,
  searchBuildersForDiscovery,
} from "@/services/discoverySearchService";
import type { Builder, Project } from "@/types/accelerator";

describe("discoverySearchService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockWhere.mockReturnThis();
    mockLimit.mockReturnThis();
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
});
