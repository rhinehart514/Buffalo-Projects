import { beforeEach, describe, expect, it, vi } from "vitest";

const firestore = vi.hoisted(() => {
  type MockDoc = { id: string; data: () => Record<string, unknown> };
  let docs: MockDoc[] = [];
  const query = {
    doc: vi.fn(),
    collection: vi.fn(),
    where: vi.fn(),
    orderBy: vi.fn(),
    limit: vi.fn(),
    startAfter: vi.fn(),
    get: vi.fn(async () => ({ docs })),
  };
  query.doc.mockReturnValue(query);
  query.collection.mockReturnValue(query);
  query.where.mockReturnValue(query);
  query.orderBy.mockReturnValue(query);
  query.limit.mockReturnValue(query);
  query.startAfter.mockReturnValue(query);

  return {
    collection: vi.fn(() => query),
    query,
    setDocs(nextDocs: MockDoc[]) {
      docs = nextDocs;
    },
    reset() {
      docs = [];
      this.collection.mockClear();
      Object.values(query).forEach((value) => {
        if (typeof value === "function" && "mockClear" in value) {
          value.mockClear();
        }
      });
      query.doc.mockReturnValue(query);
      query.collection.mockReturnValue(query);
      query.where.mockReturnValue(query);
      query.orderBy.mockReturnValue(query);
      query.limit.mockReturnValue(query);
      query.startAfter.mockReturnValue(query);
    },
  };
});

vi.mock("@/middleware/rateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock("@/services/acceleratorService", () => ({
  getBuilderByHandle: vi.fn(),
  getBuilderProjects: vi.fn(),
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: firestore.collection,
  },
}));

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import {
  getBuilderByHandle,
  getBuilderProjects,
} from "@/services/acceleratorService";
import { GET } from "../route";

const params = { params: Promise.resolve({ handle: "jordan" }) };

function request(path = "http://localhost/api/builders/jordan/milestones") {
  return new Request(path, { method: "GET" });
}

function timestamp(iso: string) {
  return {
    toDate: () => new Date(iso),
  };
}

function milestoneDoc(
  id: string,
  data: Record<string, unknown>,
): { id: string; data: () => Record<string, unknown> } {
  return {
    id,
    data: () => ({
      shipped: id,
      learned: "Learned",
      next: "Next",
      publishedAt: timestamp("2026-05-12T12:00:00.000Z"),
      createdAt: timestamp("2026-05-12T11:00:00.000Z"),
      ...data,
    }),
  };
}

describe("GET /api/builders/[handle]/milestones", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    firestore.reset();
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
    ] as any);
    firestore.setDocs([
      milestoneDoc("profile-milestone", {}),
      milestoneDoc("public-project-milestone", { projectId: "public-project" }),
      milestoneDoc("link-project-milestone", { projectId: "link-project" }),
    ]);
  });

  it("filters project-linked milestones to public projects", async () => {
    const res = await GET(request(), params);
    const data = (await res.json()) as {
      milestones: Array<{ id: string; projectId: string | null }>;
    };

    expect(res.status).toBe(200);
    expect(data.milestones.map((milestone) => milestone.id)).toEqual([
      "profile-milestone",
      "public-project-milestone",
    ]);
  });

  it("includes a link-only project's milestones when the exact project token is present", async () => {
    const res = await GET(
      request(
        "http://localhost/api/builders/jordan/milestones?token=link-token",
      ),
      params,
    );
    const data = (await res.json()) as {
      milestones: Array<{ id: string; projectId: string | null }>;
    };

    expect(res.status).toBe(200);
    expect(data.milestones.map((milestone) => milestone.id)).toEqual([
      "profile-milestone",
      "public-project-milestone",
      "link-project-milestone",
    ]);
  });

  it("returns an empty page for an invisible project filter", async () => {
    const res = await GET(
      request(
        "http://localhost/api/builders/jordan/milestones?projectId=link-project",
      ),
      params,
    );
    const data = (await res.json()) as {
      milestones: Array<{ id: string }>;
      nextCursor: string | null;
    };

    expect(res.status).toBe(200);
    expect(data).toEqual({ milestones: [], nextCursor: null });
    expect(firestore.query.get).not.toHaveBeenCalled();
  });
});
