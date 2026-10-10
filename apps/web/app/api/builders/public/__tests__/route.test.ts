import { describe, it, expect, vi, beforeEach } from "vitest";
import type * as WorkEntryServiceModule from "@/services/workEntryService";

vi.mock("@/middleware/rateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock("@/services/domainService", () => ({
  listPublicBuilders: vi.fn(),
}));

// oxlint-disable-next-line anti-slop/no-module-mocking -- The route test isolates the canonical persistence boundary.
vi.mock("@/projects/repository", () => ({
  getBuilderProjects: vi.fn().mockResolvedValue([]),
  getProject: vi.fn().mockResolvedValue(null),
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

// oxlint-disable-next-line anti-slop/no-module-mocking -- The route test isolates the canonical Vouch boundary.
vi.mock("@/services/vouchService", () => ({
  getVouchesForBuilder: vi.fn().mockResolvedValue([]),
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
import { getBuilderProjects } from "@/projects/repository";
import { listPublicBuilders } from "@/services/domainService";
import { getVouchesForBuilder } from "@/services/vouchService";
import { getWorkEntries } from "@/services/workEntryService";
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
    vi.mocked(listPublicBuilders).mockResolvedValue([]);
    vi.mocked(getBuilderProjects).mockResolvedValue([]);
    vi.mocked(getWorkEntries).mockResolvedValue([]);
    vi.mocked(getVouchesForBuilder).mockResolvedValue([]);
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
    const projectedAvatarUrl =
      "https://firebasestorage.googleapis.com/v0/b/demo-buffalo/o/profile_images%2Fu1%2Favatar.png?alt=media&token=projected-download-token";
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
        privacy: "public",
        handle: "alice",
        name: "Alice",
        email: "alice@test.com",
        oneLiner: "Building AI tools",
        track: "builder",
        tags: ["ai"],
        avatarUrl: projectedAvatarUrl,
        mode: "cohort",
        secretField: "should-not-appear",
      },
      {
        uid: "u2",
        privacy: "public",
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
      avatarUrl: projectedAvatarUrl,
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
        avatarUrl: projectedAvatarUrl,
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

  it("keeps a real Builder with no public Projects as a genuine empty directory", async () => {
    vi.mocked(listPublicBuilders).mockResolvedValue([
      {
        uid: "u1",
        privacy: "public",
        handle: "alice",
        name: "Alice",
        track: "builder",
        tags: [],
        mode: "solo",
      },
    ] as any);

    const response = await GET(makeGetRequest());

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ builders: [], count: 0 });
    expect(getBuilderProjects).toHaveBeenCalledWith("u1");
    expect(getWorkEntries).toHaveBeenCalledWith("u1", {
      publicOnly: true,
      limit: 20,
    });
    expect(getVouchesForBuilder).toHaveBeenCalledWith("u1");
  });

  it.each([
    [
      "Project",
      () =>
        vi
          .mocked(getBuilderProjects)
          .mockRejectedValueOnce(new Error("projects unavailable")),
    ],
    [
      "WorkEntry",
      () =>
        vi
          .mocked(getWorkEntries)
          .mockRejectedValueOnce(new Error("work unavailable")),
    ],
    [
      "Vouch",
      () =>
        vi
          .mocked(getVouchesForBuilder)
          .mockRejectedValueOnce(new Error("vouches unavailable")),
    ],
  ])(
    "returns explicit unavailability when one Builder's %s aggregate fails",
    async (_aggregate, failRead) => {
      vi.mocked(listPublicBuilders).mockResolvedValue([
        {
          uid: "u1",
          privacy: "public",
          handle: "alice",
          name: "Alice",
          track: "builder",
          tags: [],
          mode: "solo",
        },
      ] as any);
      failRead();

      const response = await GET(makeGetRequest());
      const body = await response.json();

      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(response.headers.get("retry-after")).toBe("30");
      expect(body).toEqual({
        error: "Public builder directory is temporarily unavailable",
      });
      expect(body).not.toHaveProperty("builders");
      expect(body).not.toHaveProperty("count");
    },
  );

  it("returns explicit unavailability when the Builder directory read fails", async () => {
    vi.mocked(listPublicBuilders).mockRejectedValue(new Error("DB error"));

    const response = await GET(makeGetRequest());

    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("retry-after")).toBe("30");
    await expect(response.json()).resolves.toEqual({
      error: "Public builder directory is temporarily unavailable",
    });
  });

  it("leaves out private and directory-opted-out Builders", async () => {
    // SAFETY: The route reads only these Project fields for visibility.
    vi.mocked(getBuilderProjects).mockResolvedValue([
      {
        id: "project-1",
        builderId: "listed",
        title: "Launch Kit",
        privacy: "public",
        order: 1,
      },
    ] as any);
    const base = { track: "builder", tags: [], mode: "solo" };
    // SAFETY: The directory projection reads only these Builder fields.
    vi.mocked(listPublicBuilders).mockResolvedValue([
      {
        ...base,
        uid: "listed",
        handle: "listed",
        name: "Listed",
        privacy: "public",
      },
      {
        ...base,
        uid: "unlisted",
        handle: "unlisted",
        name: "Unlisted",
        privacy: "public",
        showInDirectory: false,
      },
      {
        ...base,
        uid: "private",
        handle: "private",
        name: "Private",
        privacy: "private",
        showInDirectory: true,
      },
    ] as any);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.builders.map((b: { handle: string }) => b.handle)).toEqual([
      "listed",
    ]);
    expect(getBuilderProjects).toHaveBeenCalledTimes(1);
  });
});
