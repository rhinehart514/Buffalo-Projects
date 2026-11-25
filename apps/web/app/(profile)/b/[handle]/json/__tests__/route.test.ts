import { beforeEach, describe, expect, it, vi } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { projectSchema } from "@buffalo/schema";
import { z } from "zod";
import type * as EnvModule from "@/utils/env";

vi.mock("@/utils/env", async (importActual) => {
  const actual = await importActual<typeof EnvModule>();
  return {
    ...actual,
    getSiteUrl: vi.fn(() => "https://buffalo.test"),
  };
});

import { createBuilderJsonHandler } from "../handler";
import {
  resolvePublicBuilderRecord,
  type PublicBuilderReadDependencies,
  type PublicBuilderRecordProjection,
} from "@/composition/publicBuilderReads";
import type { BuilderReadModel } from "@/domain/builderContract";
import type { Project } from "@/domain/projectContract";
import type { PublicEngagementCredit } from "@/projectEngagements/contracts";

const getBuilderByHandle = vi.fn<PublicBuilderReadDependencies["getBuilder"]>();
const getBuilderProjects =
  vi.fn<PublicBuilderReadDependencies["getProjects"]>();
const getVouchesForBuilder =
  vi.fn<PublicBuilderReadDependencies["getVouches"]>();
const getWorkEntries = vi.fn<PublicBuilderReadDependencies["getProjectWork"]>();
const listProfileCredits =
  vi.fn<PublicBuilderReadDependencies["getOrganizationCredits"]>();
const listPartyCredits =
  vi.fn<NonNullable<PublicBuilderReadDependencies["getPartyCredits"]>>();
const dependencies: PublicBuilderReadDependencies = {
  getBuilder: getBuilderByHandle,
  getProjects: getBuilderProjects,
  getProject: vi.fn(),
  getVouches: getVouchesForBuilder,
  getProjectWork: getWorkEntries,
  getOwnerCredits: vi.fn(async () => []),
  getOrganizationCredits: listProfileCredits,
  getPartyCredits: listPartyCredits,
  getShownSkills: vi.fn(async () => []),
  getPublicWork: async (builderId, options) => {
    const entries = await getWorkEntries(builderId, {
      publicOnly: true,
      limit: options.limit,
    });
    return entries
      .filter(
        (entry) =>
          !entry.projectId || options.visibleProjectIds.has(entry.projectId),
      )
      .sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime())
      .reverse();
  },
};
const GET = createBuilderJsonHandler((input) =>
  resolvePublicBuilderRecord(input, dependencies),
);

const params = { params: Promise.resolve({ handle: "jordan" }) };

const builtFor: PublicEngagementCredit = {
  id: "engagement-1",
  role: "requester",
  label: "Built for",
  partyLabel: "Asked for",
  party: {
    kind: "organization",
    id: "organization:hub",
    name: "The Hub",
    path: "/organizations/the-hub",
  },
  projectTitle: "Room booking",
  projectPath: "/b/jordan/room-booking",
  creditedAt: "2026-10-07T15:00:00.000Z",
};
const madeWith: PublicEngagementCredit = {
  id: "engagement-2",
  role: "contributor",
  label: "Made with",
  partyLabel: "Helped make",
  party: { kind: "builder", id: "dan", name: "Dan Reyes", path: "/b/dan" },
  projectTitle: "Room booking",
  projectPath: "/b/jordan/room-booking",
  creditedAt: "2026-10-08T15:00:00.000Z",
};
const helped: PublicEngagementCredit = {
  id: "engagement-3",
  role: "contributor",
  label: "Made with",
  partyLabel: "Helped make",
  builderName: "Maya Chen",
  party: {
    kind: "builder",
    id: "builder-1",
    name: "Jordan Builder",
    path: "/b/jordan",
  },
  projectTitle: "Mural wall",
  projectPath: "/b/maya/mural-wall",
  creditedAt: "2026-10-09T15:00:00.000Z",
};
describe("GET /b/[handle]/json GitHub wire bytes", () => {
  const stats = {
    commitActivity: [0, 1, 2],
    languages: { TypeScript: 2 },
    totalStars: 3,
    totalForks: 1,
    repoCount: 1,
    topRepos: [
      {
        name: "public-repo",
        url: "https://github.com/jordan/public-repo",
        stars: 3,
        forks: 1,
        language: null,
        description: null,
        updatedAt: "2026-05-12T12:00:00.000Z",
        privateField: "must not leak",
      },
    ],
    recentCommits: [
      {
        message: 'Ship JSON "bytes"',
        date: "2026-05-12T12:00:00.000Z",
        repo: "public-repo",
        sha: "abc123",
        privateField: "must not leak",
      },
    ],
    releases: [
      {
        tag: "v1",
        name: "First release",
        date: "2026-05-12T12:00:00.000Z",
        repo: "public-repo",
        privateField: "must not leak",
      },
    ],
    syncedAt: "2026-05-12T12:00:00.000Z",
    privateField: "must not leak",
  };

  it.each(["with username", "without username", "without stats"])(
    "preserves the complete response %s",
    async (scenario) => {
      const record: PublicBuilderRecordProjection = {
        builder: {
          name: "Jordan Builder",
          handle: "jordan",
          track: "builder",
          tags: [],
          ...(scenario === "with username"
            ? { githubUsername: "jordan" }
            : undefined),
          ...(scenario === "without stats"
            ? undefined
            : { githubStats: stats }),
        },
        privacy: "public",
        profileUrl: "https://buffalo.test/b/jordan",
        jsonUrl: "https://buffalo.test/b/jordan/json",
        cacheScope: "public",
        agentIdentity: { seekingTypes: [], metric: null, createdAt: null },
        projects: [],
        vouches: [],
        workEntries: [],
        ownerCreditsByProject: {},
        organizationCredits: [],
        personCredits: [],
        partyCredits: [],
      };
      const handler = createBuilderJsonHandler(async () => ({
        status: "found",
        value: record,
      }));
      const response = await handler(
        new Request("https://buffalo.test/b/jordan/json"),
        params,
      );

      expect(response.status).toBe(200);
      const body = await response.text();
      expect(body).not.toContain("must not leak");
      expect(body).toMatchSnapshot();
    },
  );
});

describe("GET /b/[handle]/json organization credits", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listProfileCredits.mockResolvedValue([]);
    listPartyCredits.mockResolvedValue([]);
    vi.mocked(getVouchesForBuilder).mockResolvedValue([]);
    vi.mocked(getWorkEntries).mockResolvedValue([]);
    vi.mocked(getBuilderProjects).mockResolvedValue([
      {
        id: "room-booking",
        builderId: "builder-1",
        title: "Room booking",
        privacy: "public",
      },
      {
        id: "link-project",
        builderId: "builder-1",
        title: "Link Project",
        privacy: "link",
        shareToken: "project-token",
      },
      { id: "private-project", title: "Private", privacy: "private" },
    ] as Project[]);
    vi.mocked(listProfileCredits).mockResolvedValue([builtFor, madeWith]);
    listPartyCredits.mockResolvedValue([helped]);
  });

  it("lists accepted work and asks only about visible public Projects", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
      track: "builder",
      tags: [],
      privacy: "public",
    } as BuilderReadModel);

    const res = await GET(
      new Request("https://buffalo.test/b/jordan/json?token=project-token"),
      params,
    );
    // SAFETY: the route returns this JSON shape; the assertions below check every field read.
    const data = (await res.json()) as {
      organizationCredits: unknown[];
      personCredits: unknown[];
      creditsOnOthersProjects: unknown[];
      trustGraph: {
        creditedByOrganization: number;
        creditedByPerson: number;
        creditedOnOthersProjects: number;
      };
    };

    // The link-only Project is visible through its token but carries no credit.
    expect(vi.mocked(listProfileCredits)).toHaveBeenCalledWith([
      {
        ownerId: "builder-1",
        projectId: "room-booking",
        projectPath: "/b/jordan/room-booking",
      },
    ]);
    expect(data.organizationCredits).toEqual([
      {
        id: builtFor.id,
        role: "requester",
        label: "Built for",
        trust: "accepted_by_organization",
        organization: {
          name: "The Hub",
          url: "https://buffalo.test/organizations/the-hub",
        },
        project: {
          title: "Room booking",
          pageUrl: "https://buffalo.test/b/jordan/room-booking",
        },
        creditedAt: "2026-10-07T15:00:00.000Z",
      },
    ]);
    expect(data.trustGraph.creditedByOrganization).toBe(1);
    // Credits from people ride beside the Organization ones, never inside them.
    expect(data.personCredits).toEqual([
      {
        id: madeWith.id,
        role: "contributor",
        label: "Made with",
        trust: "confirmed_by_person",
        person: { name: "Dan Reyes", url: "https://buffalo.test/b/dan" },
        project: {
          title: "Room booking",
          pageUrl: "https://buffalo.test/b/jordan/room-booking",
        },
        creditedAt: "2026-10-08T15:00:00.000Z",
      },
    ]);
    expect(data.creditsOnOthersProjects).toEqual([
      {
        id: helped.id,
        role: "contributor",
        label: "Helped make",
        trust: "confirmed_by_project_builder",
        projectBuilder: "Maya Chen",
        project: {
          title: "Mural wall",
          pageUrl: "https://buffalo.test/b/maya/mural-wall",
        },
        creditedAt: "2026-10-09T15:00:00.000Z",
      },
    ]);
    expect(data.trustGraph.creditedByPerson).toBe(1);
    expect(data.trustGraph.creditedOnOthersProjects).toBe(1);
  });

  it("keeps a link-only profile's token on credited Project links", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
      track: "builder",
      tags: [],
      privacy: "link",
      shareToken: "profile-token",
    } as BuilderReadModel);

    const res = await GET(
      new Request("https://buffalo.test/b/jordan/json?token=profile-token"),
      params,
    );
    // SAFETY: the route returns this JSON shape; the assertions below check every field read.
    const data = (await res.json()) as {
      organizationCredits: Array<{ project: { pageUrl: string } }>;
    };

    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(data.organizationCredits[0]?.project.pageUrl).toBe(
      "https://buffalo.test/b/jordan/room-booking?token=profile-token",
    );
  });

  it("identifies a co-owned Project's credit while rechecking page consent and ownership", async () => {
    const coowner: BuilderReadModel = {
      uid: "coowner",
      handle: "coowner",
      name: "Fictional Coowner",
      email: "coowner@example.test",
      track: "builder",
      role: "builder",
      mode: "solo",
      tags: [],
      privacy: "public",
    };
    let shared = projectSchema.parse({
      id: "room-booking",
      builderId: "builder-1",
      title: "Room booking",
      description: "Shared work",
      privacy: "public",
      coOwnerIds: [coowner.uid],
      ownerPageVisible: [coowner.uid],
      createdAt: new Date("2026-10-07T12:00:00Z"),
      lastActiveAt: new Date("2026-10-07T12:00:00Z"),
    });
    getBuilderByHandle.mockResolvedValue(coowner);
    getBuilderProjects.mockImplementation(async () => [shared]);
    listProfileCredits.mockImplementation(async (references) => {
      const admitted = references.find(
        (reference) =>
          reference.ownerId === "builder-1" &&
          reference.projectId === shared.id,
      );
      return admitted
        ? [
            {
              ...builtFor,
              projectPath: admitted.projectPath ?? builtFor.projectPath,
            },
          ]
        : [];
    });
    const packetSchema = z.object({
      organizationCredits: z.array(
        z.object({
          id: z.string(),
          project: z.object({ pageUrl: z.string() }),
        }),
      ),
    });
    const readPacket = async () => {
      const response = await GET(
        new Request("https://buffalo.test/b/coowner/json"),
        { params: Promise.resolve({ handle: coowner.handle }) },
      );
      expect(response.status).toBe(200);
      return packetSchema.parse(await response.json());
    };
    const packet = await readPacket();
    expect(packet.organizationCredits.map((credit) => credit.id)).toEqual([
      builtFor.id,
    ]);
    expect(packet.organizationCredits[0]?.project.pageUrl).toBe(
      "https://buffalo.test/b/coowner/room-booking",
    );
    expect(listProfileCredits).toHaveBeenLastCalledWith([
      {
        ownerId: "builder-1",
        projectId: shared.id,
        projectPath: "/b/coowner/room-booking",
      },
    ]);
    shared = { ...shared, ownerPageVisible: [] };
    expect((await readPacket()).organizationCredits).toEqual([]);
    shared = { ...shared, ownerPageVisible: [coowner.uid], coOwnerIds: [] };
    expect((await readPacket()).organizationCredits).toEqual([]);
  });

  it("renders the record without credits when they cannot be read", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
      track: "builder",
      tags: [],
      privacy: "public",
    } as BuilderReadModel);
    vi.mocked(listProfileCredits).mockRejectedValueOnce(new Error("offline"));
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    const res = await GET(
      new Request("https://buffalo.test/b/jordan/json"),
      params,
    );
    // SAFETY: the route returns this JSON shape; the assertions below check every field read.
    const data = (await res.json()) as { organizationCredits: unknown[] };

    expect(res.status).toBe(200);
    expect(data.organizationCredits).toEqual([]);
    consoleError.mockRestore();
  });
});

describe("GET /b/[handle]/json", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listProfileCredits.mockResolvedValue([]);
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
      track: "builder",
      tags: [],
      privacy: "public",
    } as any);
    vi.mocked(getBuilderProjects).mockResolvedValue([]);
    vi.mocked(getVouchesForBuilder).mockResolvedValue([]);
    vi.mocked(getWorkEntries).mockResolvedValue([]);
  });

  it.each(["projects", "vouches"])(
    "returns an explicit unavailable response when the %s aggregate cannot be read",
    async (aggregate) => {
      const indexError = Object.assign(
        new Error("9 FAILED_PRECONDITION: The query requires an index."),
        { code: 9 },
      );
      if (aggregate === "projects") {
        vi.mocked(getBuilderProjects).mockRejectedValue(indexError);
      } else {
        vi.mocked(getVouchesForBuilder).mockRejectedValue(indexError);
      }

      const response = await GET(
        new Request("https://buffalo.test/b/jordan/json"),
        params,
      );

      expect(response.status).toBe(503);
      expect(response.headers.get("Cache-Control")).toBe("private, no-store");
      expect(response.headers.get("Retry-After")).toBe("30");
      expect(await response.json()).toEqual({
        error: "Public record is temporarily unavailable",
      });
      expect(getWorkEntries).not.toHaveBeenCalled();
    },
  );

  it("returns an explicit unavailable response when the public work log cannot be read", async () => {
    vi.mocked(getBuilderProjects).mockResolvedValue([]);
    vi.mocked(getWorkEntries).mockRejectedValue(
      new Error("workEntries index unavailable"),
    );

    const response = await GET(
      new Request("https://buffalo.test/b/jordan/json"),
      params,
    );

    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Retry-After")).toBe("30");
    expect(await response.json()).toEqual({
      error: "Public record is temporarily unavailable",
    });
  });

  it("shares only a truly public record requested without a bearer token", async () => {
    vi.mocked(getBuilderProjects).mockResolvedValue([]);

    const response = await GET(
      new Request("https://buffalo.test/b/jordan/json"),
      params,
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("never shares a link-profile response authorized by its bearer token", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
      track: "builder",
      tags: [],
      privacy: "link",
      shareToken: "profile-token",
    } as any);
    vi.mocked(getBuilderProjects).mockResolvedValue([]);

    const response = await GET(
      new Request("https://buffalo.test/b/jordan/json?token=profile-token"),
      params,
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("does not cache an invalid-token or private-profile miss", async () => {
    vi.mocked(getBuilderByHandle).mockResolvedValue(null);

    const response = await GET(
      new Request("https://buffalo.test/b/jordan/json?token=stale-token"),
      params,
    );

    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("never serializes Firestore timestamp internals in public Vouches", async () => {
    const completedAt = new Date("2026-05-10T14:00:00.000Z");
    vi.mocked(getBuilderProjects).mockResolvedValue([]);
    vi.mocked(getVouchesForBuilder).mockResolvedValue([
      {
        id: "timestamp-vouch",
        builderId: "builder-1",
        authorName: "Mentor",
        authorRole: "TA",
        text: "Observed the work.",
        completedAt: Timestamp.fromDate(completedAt),
      },
      {
        id: "malformed-vouch",
        builderId: "builder-1",
        authorName: "Reviewer",
        authorRole: null,
        text: "Malformed persistence must not leak.",
        completedAt: {
          _seconds: 123,
          _nanoseconds: 456,
          toDate: () => {
            throw new Error("invalid timestamp");
          },
        },
      },
    ] as any);

    const response = await GET(
      new Request("https://buffalo.test/b/jordan/json"),
      params,
    );
    const body = (await response.json()) as {
      vouches: Array<{ completedAt: string | null }>;
    };

    expect(body.vouches.map((vouch) => vouch.completedAt)).toEqual([
      completedAt.toISOString(),
    ]);
    expect(JSON.stringify(body)).not.toMatch(/_seconds|_nanoseconds/);
  });

  it("does not expose private projects for an arbitrary token", async () => {
    vi.mocked(getBuilderProjects).mockResolvedValue([
      {
        id: "public-project",
        builderId: "builder-1",
        title: "Public Project",
        privacy: "public",
      },
      {
        id: "private-project",
        builderId: "builder-1",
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
        builderId: "builder-1",
        title: "Link Project",
        privacy: "link",
        shareToken: "real-token",
      },
      {
        id: "other-link-project",
        builderId: "builder-1",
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
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(data.projects.map((p) => p.title)).toEqual(["Link Project"]);
  });

  it("does not revive a private project with its stale former token", async () => {
    vi.mocked(getBuilderProjects).mockResolvedValue([
      {
        id: "private-project",
        builderId: "builder-1",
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
        builderId: "builder-1",
        title: "Public Project",
        privacy: "public",
      },
      {
        id: "link-project",
        builderId: "builder-1",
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
      trustGraph: Record<string, unknown>;
      agentBrief: { caveats: string[] };
    };

    expect(publicData.projects.map((p) => p.title)).toEqual(["Public Project"]);
    // Anonymous readers never learn how many Projects are withheld.
    expect(publicData.trustGraph).not.toHaveProperty("hiddenProjectCount");
    expect(publicData.agentBrief.caveats.join(" ")).not.toMatch(
      /require a different share token/u,
    );

    const linkRes = await GET(
      new Request("https://buffalo.test/b/jordan/json?token=link-token"),
      params,
    );
    const linkData = (await linkRes.json()) as {
      projects: Array<{ title: string }>;
      trustGraph: Record<string, unknown>;
    };

    expect(linkData.trustGraph["hiddenProjectCount"]).toBe(0);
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
      privacy: "public",
      oneLiner: "Builds useful tools fast.",
      lastActiveAt: new Date("2026-05-10T12:00:00.000Z"),
      createdAt: new Date("2026-05-01T12:00:00.000Z"),
    } as any);
    vi.mocked(getBuilderProjects).mockResolvedValue([
      {
        id: "project-1",
        builderId: "builder-1",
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
      {
        // Plenty of testimony, no inspectable evidence: must not outrank.
        id: "project-2",
        builderId: "builder-1",
        slug: "quoted",
        title: "Quoted",
        description: "Praised, nothing to open.",
        privacy: "public",
        lastActiveAt: new Date("2026-05-08T12:00:00.000Z"),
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
      ...["a", "b", "c", "d", "e"].map((id) => ({
        id: `quoted-${id}`,
        projectId: "project-2",
        authorName: id,
        authorRole: "Peer",
        text: "Good work.",
        completedAt: new Date("2026-05-10T14:00:00.000Z"),
      })),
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
      trustGraph: { loggedByMcp: number };
      interfaces: {
        builderMcp: { package: string };
        hostedDiscoveryMcp?: unknown;
      };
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
      // The five items under this project's own evidence, not its ordering score.
      evidenceCount: 5,
    });
    expect(data.agentBrief.recentVelocity.activeSourceTypes).toEqual(["mcp"]);
    expect(data.trustGraph.loggedByMcp).toBe(1);
    // Testimony is shown, never tallied.
    expect(data.trustGraph).not.toHaveProperty("vouchedByPerson");
    expect(data).not.toHaveProperty("vouchCount");
    expect(data.projects[0]).not.toHaveProperty("vouchCount");
    expect(data.interfaces.builderMcp.package).toBe("buffalo-projects-mcp");
    expect(data.interfaces).not.toHaveProperty("hostedDiscoveryMcp");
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
      privacy: "public",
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
        builderId: "builder-1",
        title: "Public Project",
        privacy: "public",
        githubRepoUrl: "https://github.com/jordan/public-repo",
      },
      {
        id: "private-project",
        builderId: "builder-1",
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
      vouches: Array<{ text: string | null; confirmed: boolean }>;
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
    expect(publicData).not.toHaveProperty("vouchCount");
    // A typed name is marked unconfirmed in the data, not only on the page.
    expect(publicData.vouches.map((vouch) => vouch.confirmed)).toEqual([
      false,
      false,
    ]);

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
      vouches: Array<{ text: string | null; confirmed: boolean }>;
    };

    expect(privateData.github?.topRepos.map((repo) => repo.name)).toEqual([
      "public-repo",
    ]);
    expect(
      privateData.github?.recentCommits.map((commit) => commit.message),
    ).toEqual(["public commit"]);
    // A stale token on a private Project cannot expand the public scope.
    expect(privateData.workLog.map((entry) => entry.github?.message)).toEqual([
      undefined,
      "public commit",
    ]);
    expect(privateData.vouches.map((vouch) => vouch.text)).toEqual([
      "Saw the public project.",
      "Saw the builder work.",
    ]);
    expect(privateData).not.toHaveProperty("vouchCount");
  });
});
