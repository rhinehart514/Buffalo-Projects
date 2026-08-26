// oxlint-disable anti-slop/no-module-mocking -- isolate auth, rate limiting, owner lookup, and aggregation reads.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { enforce, getBuilder, getRecentViewAggregations, verifyAuth } = vi.hoisted(
  () => ({
    enforce: vi.fn(),
    getBuilder: vi.fn(),
    getRecentViewAggregations: vi.fn(),
    verifyAuth: vi.fn(),
  }),
);

vi.mock("@/lib/auth", () => ({ verifyAuth }));
vi.mock("@/lib/rateLimit", () => ({ enforce }));
vi.mock("@/services/domainService", () => ({ getBuilder }));
vi.mock("@/services/profileViewService", () => ({ getRecentViewAggregations }));
vi.mock("@/utils/logger", () => ({ logger: { error: vi.fn() } }));

import { GET } from "../route";

const decoded = { uid: "builder-1" };
const builder = { uid: "builder-1", handle: "builder-one" };

function request(): Request {
  return new Request("http://localhost/api/builder/me/profile-views");
}

function dateOffset(daysAgo: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - daysAgo);
  return date.toISOString().slice(0, 10);
}

describe("GET /api/builder/me/profile-views", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyAuth.mockResolvedValue(decoded);
    enforce.mockResolvedValue(null);
    getBuilder.mockResolvedValue(builder);
    getRecentViewAggregations.mockResolvedValue([]);
  });

  it("requires authentication before reading owner data", async () => {
    verifyAuth.mockResolvedValue(null);

    const response = await GET(request());

    expect(response.status).toBe(401);
    expect(enforce).not.toHaveBeenCalled();
    expect(getBuilder).not.toHaveBeenCalled();
  });

  it("returns the limiter response before querying the owner or aggregations", async () => {
    const limited = new Response("limited", { status: 429 });
    enforce.mockResolvedValue(limited);

    const response = await GET(request());

    expect(response).toBe(limited);
    expect(getBuilder).not.toHaveBeenCalled();
    expect(getRecentViewAggregations).not.toHaveBeenCalled();
  });

  it("does not expose data when the authenticated builder is missing", async () => {
    getBuilder.mockResolvedValue(null);

    const response = await GET(request());

    expect(response.status).toBe(404);
    expect(getRecentViewAggregations).not.toHaveBeenCalled();
  });

  it("returns bounded neutral trend data with private caching disabled", async () => {
    const response = await GET(request());

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      thisWeekViews: 0,
      lastWeekViews: 0,
      trend: "neutral",
      trendPercent: 0,
      thisWeek: 0,
      lastWeek: 0,
      trendDirection: "flat",
    });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(getRecentViewAggregations).toHaveBeenCalledWith("builder-1", 14);
  });

  it("aggregates this week and last week into an upward trend", async () => {
    getRecentViewAggregations.mockResolvedValue([
      { date: dateOffset(1), viewCount: 8 },
      { date: dateOffset(8), viewCount: 4 },
      { date: dateOffset(20), viewCount: 100 },
    ]);

    const response = await GET(request());

    await expect(response.json()).resolves.toMatchObject({
      thisWeekViews: 8,
      lastWeekViews: 4,
      trend: "up",
      trendPercent: 100,
      trendDirection: "up",
    });
  });

  it("reports a downward trend without exposing a negative percentage", async () => {
    getRecentViewAggregations.mockResolvedValue([
      { date: dateOffset(2), viewCount: 2 },
      { date: dateOffset(9), viewCount: 6 },
    ]);

    const response = await GET(request());

    await expect(response.json()).resolves.toMatchObject({
      thisWeekViews: 2,
      lastWeekViews: 6,
      trend: "down",
      trendPercent: 67,
      trendDirection: "down",
    });
  });

  it("ignores malformed and out-of-window stored aggregations", async () => {
    getRecentViewAggregations.mockResolvedValue([
      { date: dateOffset(1), viewCount: "not-a-number" },
      { date: "not-a-date", viewCount: 20 },
      { date: dateOffset(30), viewCount: 100 },
    ]);

    const response = await GET(request());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      thisWeekViews: 0,
      lastWeekViews: 0,
      trend: "neutral",
      trendPercent: 0,
    });
    expect(JSON.stringify(body)).not.toContain("NaN");
  });

  it("returns a generic private error when aggregation storage fails", async () => {
    getRecentViewAggregations.mockRejectedValue(new Error("Firestore unavailable"));

    const response = await GET(request());

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Failed to fetch profile views",
    });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});
