// oxlint-disable anti-slop/no-module-mocking -- isolate owner auth and metric-history persistence boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { adminDb, get, query, verifyAuth } = vi.hoisted(() => {
  const query = {
    get: vi.fn(),
    limit: vi.fn(),
    orderBy: vi.fn(),
    where: vi.fn(),
  };
  query.where.mockReturnValue(query);
  query.orderBy.mockReturnValue(query);
  query.limit.mockReturnValue(query);
  const metricCollection = {
    where: query.where,
    orderBy: query.orderBy,
    limit: query.limit,
  };
  const builders = {
    doc: vi.fn(() => ({ collection: vi.fn(() => metricCollection) })),
  };
  return {
    get: query.get,
    query,
    verifyAuth: vi.fn(),
    adminDb: { collection: vi.fn(() => builders) },
  };
});

vi.mock("@/lib/auth", () => ({ verifyAuth }));
vi.mock("@/services/firebaseAdmin", () => ({
  adminDb,
}));

import { GET } from "../route";

const decoded = { uid: "builder-1" };

function request(label: string): Request {
  return new Request(`http://localhost/api/builder/me/metrics/${label}`);
}

describe("GET /api/builder/me/metrics/[label]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyAuth.mockResolvedValue(decoded);
    get.mockResolvedValue({ docs: [] });
  });

  it("requires authentication before querying history", async () => {
    verifyAuth.mockResolvedValue(null);

    const response = await GET(request("followers"), {
      params: Promise.resolve({ label: "followers" }),
    });

    expect(response.status).toBe(401);
    expect(get).not.toHaveBeenCalled();
  });

  it("rejects invalid labels without querying Firestore", async () => {
    const response = await GET(request("unknown"), {
      params: Promise.resolve({ label: "unknown" }),
    });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Invalid metric label" });
    expect(get).not.toHaveBeenCalled();
  });

  it("aggregates bounded history while skipping malformed stored points", async () => {
    const now = new Date();
    const recent = new Date(now);
    recent.setDate(recent.getDate() - 2);
    const older = new Date(now);
    older.setDate(older.getDate() - 40);
    get.mockResolvedValue({
      docs: [
        { id: "one", data: () => ({ value: 10, recordedAt: { toDate: () => older } }) },
        { id: "bad", data: () => ({ value: "bad", recordedAt: { toDate: () => recent } }) },
        { id: "bad-timestamp", data: () => ({ value: 15, recordedAt: { toDate: () => { throw new Error("bad timestamp"); } } }) },
        { id: "two", data: () => ({ value: 20, recordedAt: { toDate: () => recent } }) },
      ],
    });

    const response = await GET(request("followers"), {
      params: Promise.resolve({ label: "followers" }),
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(body.points).toHaveLength(2);
    expect(body.aggregation).toMatchObject({ min: 10, max: 20, avg: 15, latest: 20 });
    expect(query.limit).toHaveBeenCalledWith(365);
  });

  it("returns neutral aggregates for an empty history", async () => {
    const response = await GET(request("followers"), {
      params: Promise.resolve({ label: "followers" }),
    });

    await expect(response.json()).resolves.toEqual({
      points: [],
      aggregation: { min: 0, max: 0, avg: 0, latest: 0, delta30d: 0 },
    });
  });

  it("returns a generic error when history storage fails", async () => {
    get.mockRejectedValue(new Error("Firestore unavailable"));

    const response = await GET(request("followers"), {
      params: Promise.resolve({ label: "followers" }),
    });

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Failed to load metric history",
    });
  });
});
