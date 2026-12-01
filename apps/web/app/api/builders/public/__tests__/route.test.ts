import { projectSchema } from "@buffalo/schema";
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/http/requestRateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

import { listPublicBuilders } from "../handler";

import { toPublicClientProjects } from "@/composition/publicBuilderProjection";
import {
  listPublicBuilderDirectory,
  type PublicBuilderDirectoryDependencies,
} from "@/composition/publicBuilderDirectory";
import type { BuilderReadModel } from "@/domain/builderContract";
import type { Project } from "@/domain/projectContract";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";

const AVATAR =
  "https://firebasestorage.googleapis.com/v0/b/demo-buffalo/o/profile_images%2Fu1%2Favatar.png?alt=media&token=projected-download-token";

function builder(
  uid: string,
  overrides: Partial<BuilderReadModel> = {},
): BuilderReadModel {
  // SAFETY: the directory reads only the identity fields set here.
  return {
    uid,
    handle: uid,
    name: `Builder ${uid}`,
    email: `${uid}@test.com`,
    track: "builder",
    mode: "solo",
    tags: [],
    privacy: "public",
    ...overrides,
  } as BuilderReadModel;
}

function project(
  id: string,
  builderId: string,
  privacy: "public" | "private",
  overrides: Partial<Project> = {},
): Project {
  return projectSchema.parse({
    id,
    builderId,
    title: `Project ${id}`,
    description: "A project",
    privacy,
    order: 1,
    createdAt: "2026-09-01T00:00:00Z",
    lastActiveAt: "2026-09-20T00:00:00Z",
    ...overrides,
  });
}

/**
 * The directory composition, read from these records instead of storage. The
 * public page's read shows the builder's public Projects.
 */
function directory(
  builders: BuilderReadModel[],
  projects: Record<string, Project[]>,
  overrides: Partial<PublicBuilderDirectoryDependencies> = {},
): typeof listPublicBuilderDirectory {
  const deps: PublicBuilderDirectoryDependencies = {
    listPublicBuilders: async () => builders,
    getBuilderProjects: async (uid) => projects[uid] ?? [],
    getPublicWorkEntries: async () => [],
    readPublicRecord: async (handle) => ({
      status: "found",
      value: {
        builder: { name: handle, handle, track: "builder", tags: [] },
        privacy: "public",
        profileUrl: `https://buffalo.test/b/${handle}`,
        jsonUrl: `https://buffalo.test/b/${handle}/json`,
        cacheScope: "public",
        agentIdentity: { seekingTypes: [], metric: null, createdAt: null },
        projects: toPublicClientProjects(
          (projects[handle] ?? []).filter((one) => one.privacy === "public"),
        ),
        vouches: [],
        workEntries: [],
        ownerCreditsByProject: {},
        organizationCredits: [],
        personCredits: [],
        partyCredits: [],
      },
    }),
    readGrid: async () => null,
    ...overrides,
  };
  return (options) => listPublicBuilderDirectory(options, deps);
}

const request = () =>
  new Request("http://localhost/api/builders/public", { method: "GET" });

describe("GET /api/builders/public", () => {
  beforeEach(() => {
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true } as any);
  });

  it("returns rate limit response when rate limited", async () => {
    vi.mocked(enforceApiRateLimit).mockResolvedValue({
      allowed: false,
      response: new Response(JSON.stringify({ error: "Rate limited" }), {
        status: 429,
      }),
    } as any);

    const res = await listPublicBuilders(request(), directory([], {}));
    expect(res.status).toBe(429);
  });

  it("returns only safe fields, with the Work the /builders page shows", async () => {
    const alice = builder("alice", {
      name: "Alice",
      oneLiner: "Building AI tools",
      tags: ["ai"],
      avatarUrl: AVATAR,
      mode: "cohort",
    });
    const res = await listPublicBuilders(
      request(),
      directory([alice, builder("bob")], {
        alice: [
          project("project-1", "alice", "public", {
            slug: "launch-kit",
            title: "Launch Kit",
            shareToken: "secret-token",
          }),
          project("private-project", "alice", "private"),
        ],
      }),
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.count).toBe(1);
    expect(data.builders[0]).toEqual({
      handle: "alice",
      name: "Alice",
      oneLiner: "Building AI tools",
      track: "builder",
      tags: ["ai"],
      avatarUrl: AVATAR,
      mode: "cohort",
      projects: [
        {
          id: "project-1",
          slug: "launch-kit",
          title: "Launch Kit",
          href: "/b/alice/launch-kit",
        },
      ],
      workCount: 1,
      work: [
        {
          id: "project:project-1",
          title: "Launch Kit",
          href: "/b/alice/launch-kit",
        },
      ],
      proofVisibility: {
        handle: "alice",
        name: "Alice",
        oneLiner: "Building AI tools",
        avatarUrl: AVATAR,
        latestActivityAt: "2026-09-20T00:00:00.000Z",
        projectCount: 1,
        updateCount: 0,
        readinessLabel: "Project started",
        featuredReason: "One public project is inspectable",
      },
    });
    const raw = JSON.stringify(data);
    expect(raw).not.toContain("@test.com");
    expect(raw).not.toContain("secret-token");
    expect(raw).not.toContain("private-project");
  });

  it("keeps a Builder with no Work on their page out, as a genuine empty directory", async () => {
    const res = await listPublicBuilders(
      request(),
      directory([builder("alice")], {}),
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ builders: [], count: 0 });
  });

  it("leaves out private and directory-opted-out Builders", async () => {
    const res = await listPublicBuilders(
      request(),
      directory(
        [
          builder("listed"),
          builder("unlisted", { showInDirectory: false }),
          builder("private", { privacy: "private", showInDirectory: true }),
        ],
        {
          listed: [project("p1", "listed", "public")],
          unlisted: [project("p2", "unlisted", "public")],
          private: [project("p3", "private", "public")],
        },
      ),
    );
    const data = await res.json();
    expect(data.builders.map((b: { handle: string }) => b.handle)).toEqual([
      "listed",
    ]);
  });

  it.each([
    [
      "the directory",
      { listPublicBuilders: async () => Promise.reject(new Error("DB error")) },
    ],
    [
      "one Builder's Projects",
      { getBuilderProjects: async () => Promise.reject(new Error("down")) },
    ],
    [
      "one Builder's public page",
      {
        readPublicRecord: async () => ({
          status: "unavailable" as const,
          cause: "aggregates" as const,
        }),
      },
    ],
  ] satisfies [string, Partial<PublicBuilderDirectoryDependencies>][])(
    "returns explicit unavailability when %s fails",
    async (_, failing) => {
      const res = await listPublicBuilders(
        request(),
        directory(
          [builder("alice")],
          { alice: [project("p1", "alice", "public")] },
          failing,
        ),
      );
      const body = await res.json();
      expect(res.status).toBe(503);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
      expect(res.headers.get("retry-after")).toBe("30");
      expect(body).toEqual({
        error: "Public builder directory is temporarily unavailable",
      });
    },
  );
});
