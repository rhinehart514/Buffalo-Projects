import { beforeEach, describe, expect, it, vi } from "vitest";
import { Timestamp } from "firebase-admin/firestore";

vi.mock("@/lib/http/requestRateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock("@/builders/service", () => ({
  getBuilderByHandle: vi.fn(),
}));

// oxlint-disable-next-line anti-slop/no-module-mocking -- The route test isolates the canonical persistence boundary.
vi.mock("@/projects/repository", () => ({
  getBuilderProjects: vi.fn(),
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
vi.mock("@/vouches/vouchService", () => ({
  getVouchesForBuilder: vi.fn(),
}));

import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { getBuilderProjects } from "@/projects/repository";
import { getBuilderByHandle } from "@/builders/service";
import { getVouchesForBuilder } from "@/vouches/vouchService";
import { GET } from "../route";

const params = { params: Promise.resolve({ handle: "jordan" }) };
const completedAt = new Date("2026-05-12T12:00:00.000Z");

function request(path = "http://localhost/api/builders/jordan/vouches") {
  return new Request(path, { method: "GET" });
}

describe("GET /api/builders/[handle]/vouches", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true } as any);
    vi.mocked(getBuilderByHandle).mockResolvedValue({
      uid: "builder-1",
      handle: "jordan",
      name: "Jordan Builder",
      privacy: "public",
      track: "builder",
      tags: [],
      mode: "solo",
    } as any);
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
      {
        id: "hidden-project",
        title: "Hidden Shared Project",
        privacy: "public",
        ownerPageHidden: ["builder-1"],
      },
    ] as any);
    vi.mocked(getVouchesForBuilder).mockResolvedValue([
      {
        id: "profile-vouch",
        builderId: "builder-1",
        token: "profile-token",
        authorName: "Mentor",
        authorRole: "Coach",
        text: "General proof.",
        completedAt,
        createdAt: completedAt,
      },
      {
        id: "public-project-vouch",
        builderId: "builder-1",
        projectId: "public-project",
        token: "public-token",
        authorName: "Reviewer",
        authorRole: "Lead",
        text: "Public project page.",
        completedAt,
        createdAt: completedAt,
      },
      {
        id: "link-project-vouch",
        builderId: "builder-1",
        projectId: "link-project",
        token: "link-token",
        authorName: "Client",
        authorRole: "Sponsor",
        text: "Link-only project page.",
        completedAt,
        createdAt: completedAt,
      },
      {
        id: "hidden-project-vouch",
        builderId: "builder-1",
        projectId: "hidden-project",
        token: "hidden-token",
        authorName: "Hidden Reviewer",
        authorRole: "Lead",
        text: "Hidden project page.",
        completedAt,
        createdAt: completedAt,
      },
    ] as any);
  });

  it("filters project-linked vouches to public projects", async () => {
    const res = await GET(request(), params);
    const data = (await res.json()) as {
      vouches: Array<{ id: string; text: string | null; confirmed: boolean }>;
    };

    expect(res.status).toBe(200);
    expect(data.vouches.map((vouch) => vouch.id)).toEqual([
      "profile-vouch",
      "public-project-vouch",
    ]);
    // A typed name is never presented as checked.
    expect(data.vouches.every((vouch) => vouch.confirmed === false)).toBe(true);
  });

  it("serializes SDK timestamps as ISO strings and malformed values as null", async () => {
    vi.mocked(getBuilderProjects).mockResolvedValue([]);
    vi.mocked(getVouchesForBuilder).mockResolvedValue([
      {
        id: "timestamp-vouch",
        authorName: "Mentor",
        authorRole: "Coach",
        text: "Observed the work.",
        completedAt: Timestamp.fromDate(completedAt),
      },
      {
        id: "malformed-vouch",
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

    const response = await GET(request(), params);
    const body = (await response.json()) as {
      vouches: Array<{ id: string; completedAt: string | null }>;
    };

    expect(body.vouches).toEqual([
      expect.objectContaining({
        id: "timestamp-vouch",
        completedAt: completedAt.toISOString(),
      }),
      expect.objectContaining({
        id: "malformed-vouch",
        completedAt: null,
      }),
    ]);
    expect(JSON.stringify(body)).not.toMatch(/_seconds|_nanoseconds/);
  });

  it("includes a link-only project's vouches when the exact project token is present", async () => {
    const res = await GET(
      request("http://localhost/api/builders/jordan/vouches?token=link-token"),
      params,
    );
    const data = (await res.json()) as {
      vouches: Array<{ id: string; text: string | null }>;
    };

    expect(res.status).toBe(200);
    expect(data.vouches.map((vouch) => vouch.id)).toEqual([
      "profile-vouch",
      "public-project-vouch",
      "link-project-vouch",
    ]);
  });

  it("does not expose private-project vouches with a stale former token", async () => {
    vi.mocked(getBuilderProjects).mockResolvedValue([
      {
        id: "private-project",
        title: "Must Stay Private",
        privacy: "private",
        shareToken: "stale-token",
      },
    ] as any);
    vi.mocked(getVouchesForBuilder).mockResolvedValue([
      {
        id: "profile-vouch",
        builderId: "builder-1",
        authorName: "Mentor",
        text: "General proof.",
        completedAt,
      },
      {
        id: "private-project-vouch",
        builderId: "builder-1",
        projectId: "private-project",
        authorName: "Private Reviewer",
        text: "Must not leak.",
        completedAt,
      },
    ] as any);

    const res = await GET(
      request("http://localhost/api/builders/jordan/vouches?token=stale-token"),
      params,
    );
    const data = (await res.json()) as { vouches: Array<{ id: string }> };

    expect(res.status).toBe(200);
    expect(data.vouches.map((vouch) => vouch.id)).toEqual(["profile-vouch"]);
  });
});
