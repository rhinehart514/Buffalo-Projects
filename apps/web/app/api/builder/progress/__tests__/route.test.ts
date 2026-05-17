import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/auth", () => ({
  verifyAuth: vi.fn(),
}));

vi.mock("@/middleware/rateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock("@/services/acceleratorService", () => ({
  getBuilder: vi.fn(),
  getMilestones: vi.fn(),
}));

vi.mock("@/types/accelerator", async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    WEEK_CURRICULUM: {
      1: {
        builder: { title: "Week 1 Builder", tasks: [] },
        operator: { title: "Week 1 Operator", tasks: [] },
      },
      2: {
        builder: { title: "Week 2 Builder", tasks: [] },
        operator: { title: "Week 2 Operator", tasks: [] },
      },
      3: {
        builder: { title: "Week 3 Builder", tasks: [] },
        operator: { title: "Week 3 Operator", tasks: [] },
      },
      4: {
        builder: { title: "Week 4 Builder", tasks: [] },
        operator: { title: "Week 4 Operator", tasks: [] },
      },
      5: {
        builder: { title: "Week 5 Builder", tasks: [] },
        operator: { title: "Week 5 Operator", tasks: [] },
      },
    },
  };
});

import { verifyAuth } from "@/lib/auth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { getBuilder, getMilestones } from "@/services/acceleratorService";
import { GET } from "../route";

const mockUser = { uid: "user-1" };

function makeGetRequest(): Request {
  return new Request("http://localhost/api/builder/progress", {
    method: "GET",
    headers: { Authorization: "Bearer mock-token" },
  });
}

describe("GET /api/builder/progress", () => {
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

  it("returns 401 when not authenticated", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(401);
  });

  it("returns 404 when builder not found", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(null);

    const res = await GET(makeGetRequest());
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe("Builder profile not found");
  });

  it("returns progress data for builder track", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      track: "builder",
      currentWeek: 2,
      status: "active",
    } as any);
    vi.mocked(getMilestones).mockResolvedValue([{ id: "m1", week: 1 }] as any);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.currentWeek).toBe(2);
    expect(data.completedWeeks).toEqual([1]);
    expect(data.milestones).toHaveLength(1);
    expect(data.status).toBe("active");
    expect(data.curriculum).toBeDefined();
    expect(data.currentWeekCurriculum).toBeDefined();
  });

  it("defaults currentWeek to 1 when not set", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      track: "builder",
    } as any);
    vi.mocked(getMilestones).mockResolvedValue([]);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(data.currentWeek).toBe(1);
  });

  it("uses operator curriculum for operator track", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      track: "operator",
      currentWeek: 1,
    } as any);
    vi.mocked(getMilestones).mockResolvedValue([]);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(data.currentWeekCurriculum.title).toBe("Week 1 Operator");
  });

  it("returns 500 when service throws", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockRejectedValue(new Error("DB error"));

    const res = await GET(makeGetRequest());
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe("Failed to fetch progress");
  });
});
