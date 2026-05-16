import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/adminAuth", () => ({
  verifyAdmin: vi.fn(),
}));

vi.mock("@/lib/roleAuth", () => ({
  requireRole: vi.fn(),
}));

vi.mock("@/services/chapterService", () => ({
  chapterExists: vi.fn(),
  createChapter: vi.fn(),
  listChapters: vi.fn(),
}));

vi.mock("@/services/cohortService", () => ({
  listCohorts: vi.fn(),
}));

import { verifyAdmin } from "@/lib/adminAuth";
import { listChapters } from "@/services/chapterService";
import { listCohorts } from "@/services/cohortService";
import { GET } from "../chapters/route";

function makeGetRequest(): Request {
  return new Request("http://localhost/api/admin/chapters", {
    headers: { Authorization: "Bearer mock-token" },
  });
}

describe("GET /api/admin/chapters", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not admin", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(null);

    const res = await GET(makeGetRequest());

    expect(res.status).toBe(401);
  });

  it("returns chapters with their cohorts", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue({
      uid: "admin-1",
      email: "admin@test.com",
    } as any);
    vi.mocked(listChapters).mockResolvedValue([
      {
        id: "buffalo",
        name: "Buffalo",
        city: "Buffalo",
        organizerUids: ["admin-1"],
        isFlagship: true,
        certification: "chapter-unverified",
        playbookVersion: "v1.0.0",
        startedAt: new Date("2026-01-01T00:00:00.000Z"),
        status: "active",
        stats: { totalBuilders: 2, totalAlumni: 1 },
      },
    ] as any);
    vi.mocked(listCohorts).mockResolvedValue([
      {
        id: "cohort-1",
        chapterId: "buffalo",
        name: "Spring 2026",
        slug: "spring-2026",
        status: "active",
        startDate: new Date("2026-03-01T00:00:00.000Z"),
        endDate: new Date("2026-04-01T00:00:00.000Z"),
        weeks: 5,
        tracks: ["builder"],
        builderIds: ["b-1", "b-2"],
        podSize: 4,
        createdBy: "admin-1",
        createdAt: new Date("2026-02-01T00:00:00.000Z"),
      },
    ] as any);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.chapters).toHaveLength(1);
    expect(data.chapters[0].id).toBe("buffalo");
    expect(data.chapters[0].cohorts).toHaveLength(1);
    expect(data.chapters[0].cohorts[0].id).toBe("cohort-1");
  });
});
