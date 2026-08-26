import { describe, it, expect, vi, beforeEach } from "vitest";
import type * as WorkEntryServiceModule from "@/services/workEntryService";

vi.mock("@/middleware/rateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock("@/services/domainService", () => ({
  getBuilderProjects: vi.fn().mockResolvedValue([]),
  getVouchesForBuilder: vi.fn().mockResolvedValue([]),
  listPublicBuilders: vi.fn(),
  isProjectVisibleOnBuilderPage: vi.fn(
    (project: {
      builderId?: string;
      coOwnerIds?: string[];
      ownerPageHidden?: string[];
      ownerPageVisible?: string[];
    }, builderId: string) =>
      !(project.ownerPageHidden ?? []).includes(builderId) &&
      (project.builderId === builderId ||
        !(project.coOwnerIds ?? []).includes(builderId) ||
        (project.ownerPageVisible ?? []).includes(builderId)),
  ),
}));

vi.mock("@/services/workEntryService", async () => {
  const actual = await vi.importActual<typeof WorkEntryServiceModule>(
    "@/services/workEntryService",
  );
  return {
    getWorkEntries: vi.fn().mockResolvedValue([]),
    // Use the real visibility chokepoint so the route's project filtering is
    // exercised, not faked. It is a pure function (no Firestore access).
    resolveVisibleProjectIds: actual.resolveVisibleProjectIds,
  };
});

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import {
  getBuilderProjects,
  listPublicBuilders,
} from "@/services/domainService";
import { GET } from "../route";

function makeGetRequest(): Request {
  return new Request("http://localhost/api/builders/public", {
    method: "GET",
  });
}

describe("GET /api/builders/public", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true } as any);
  });

  it("returns rate limit response when rate limited", async () => {
    const rateLimitResponse = new Response(
      JSON.stringify({ error: "Rate limited" }),
      { status: 429 },
    );
    vi.mocked(enforceApiRateLimit).mockResolvedValue({
      allowed: false,
      response: rateLimitResponse,
    } as any);

    const res = await GET(makeGetRequest());
    expect(res.status).toBe(429);
  });

  it("returns public builder data with only safe fields", async () => {
    vi.mocked(getBuilderProjects).mockImplementation(async (uid) => {
      if (uid !== "u1") {
        return [];
      }

      return [
        {
          id: "project-1",
          builderId: "u1",
          slug: "launch-kit",
          title: "Launch Kit",
          description: "A project",
          privacy: "public",
          order: 1,
          shareToken: "secret-token",
        },
        {
          id: "private-project",
          builderId: "u1",
          title: "Private Project",
          description: "Hidden",
          privacy: "private",
          order: 2,
        },
      ] as any;
    });

    vi.mocked(listPublicBuilders).mockResolvedValue([
      {
        uid: "u1",
        handle: "alice",
        name: "Alice",
        email: "alice@test.com",
        oneLiner: "Building AI tools",
        track: "builder",
        tags: ["ai"],
        avatarUrl: "https://img.com/alice.jpg",
        mode: "cohort",
        secretField: "should-not-appear",
      },
      {
        uid: "u2",
        handle: "bob",
        name: "Bob",
        email: "bob@test.com",
        oneLiner: "Shipping fast",
        track: "operator",
        tags: [],
        mode: "solo",
      },
    ] as any);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.builders).toHaveLength(1);
    expect(data.count).toBe(1);

    // Verify only safe fields are returned
    expect(data.builders[0]).toEqual({
      handle: "alice",
      name: "Alice",
      oneLiner: "Building AI tools",
      track: "builder",
      tags: ["ai"],
      avatarUrl: "https://img.com/alice.jpg",
      mode: "cohort",
      projects: [
        {
          id: "project-1",
          slug: "launch-kit",
          title: "Launch Kit",
          href: "/b/alice/launch-kit",
        },
      ],
      proofVisibility: {
        handle: "alice",
        name: "Alice",
        oneLiner: "Building AI tools",
        avatarUrl: "https://img.com/alice.jpg",
        projectCount: 1,
        updateCount: 0,
        vouchCount: 0,
        readinessLabel: "Project started",
        featuredReason: "One public project is inspectable",
      },
    });
    expect(data.builders[0].uid).toBeUndefined();
    expect(data.builders[0].email).toBeUndefined();
    expect(data.builders[0].secretField).toBeUndefined();
    expect(data.builders[0].projects[0].shareToken).toBeUndefined();

    expect(data.builders.find((builder: any) => builder.handle === "bob")).toBe(
      undefined,
    );
  });

  it("returns empty list when no builders", async () => {
    vi.mocked(listPublicBuilders).mockResolvedValue([]);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(data.builders).toEqual([]);
    expect(data.count).toBe(0);
  });

  it("returns 500 when service throws", async () => {
    vi.mocked(listPublicBuilders).mockRejectedValue(new Error("DB error"));

    const res = await GET(makeGetRequest());
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe("Failed to fetch builders");
  });
});
