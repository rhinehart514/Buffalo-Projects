// oxlint-disable anti-slop/no-module-mocking -- isolate owner auth and metric persistence boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  adminDb,
  add,
  get,
  query,
  verifyAuth,
} = vi.hoisted(() => {
  const query = {
    get: vi.fn(),
    limit: vi.fn(),
    orderBy: vi.fn(),
    startAfter: vi.fn(),
    where: vi.fn(),
  };
  query.limit.mockReturnValue(query);
  query.orderBy.mockReturnValue(query);
  query.startAfter.mockReturnValue(query);
  query.where.mockReturnValue(query);
  const metricCollection = {
    add: vi.fn(),
    limit: query.limit,
    orderBy: query.orderBy,
    startAfter: query.startAfter,
    where: query.where,
  };
  const builderRef = { collection: vi.fn(() => metricCollection) };
  const builders = { doc: vi.fn(() => builderRef) };
  return {
    add: metricCollection.add,
    get: query.get,
    query,
    verifyAuth: vi.fn(),
    adminDb: { collection: vi.fn(() => builders) },
  };
});

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "SERVER_TIMESTAMP" },
}));
vi.mock("@/lib/auth", () => ({ verifyAuth }));
vi.mock("@/services/firebaseAdmin", () => ({
  adminDb,
}));

import { GET, POST } from "../route";

const decoded = { uid: "builder-1" };
interface MetricBody {
  customLabel?: string;
  label?: string;
  projectId?: string;
  recordedAt?: string;
  unit?: string;
  value?: number;
}

function request(url = "http://localhost/api/builder/me/metrics"): Request {
  return new Request(url);
}

function postRequest(body: MetricBody): Request {
  return new Request("http://localhost/api/builder/me/metrics", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function rawPostRequest(body: string): Request {
  return new Request("http://localhost/api/builder/me/metrics", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

describe("/api/builder/me/metrics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyAuth.mockResolvedValue(decoded);
    get.mockResolvedValue({ docs: [] });
    add.mockResolvedValue({ id: "metric-1" });
  });

  it("requires authentication for reads and writes", async () => {
    verifyAuth.mockResolvedValue(null);

    const getResponse = await GET(request());
    const postResponse = await POST(postRequest({}));

    expect(getResponse.status).toBe(401);
    expect(postResponse.status).toBe(401);
    expect(get).not.toHaveBeenCalled();
    expect(add).not.toHaveBeenCalled();
  });

  it("lists at the requested bounded page and ignores malformed records", async () => {
    const recordedAt = new Date("2026-08-25T12:00:00Z");
    get.mockResolvedValue({
      docs: [
        {
          id: "metric-1",
          data: () => ({
            label: "followers",
            value: 12,
            unit: "count",
            recordedAt: { toDate: () => recordedAt },
          }),
        },
        {
          id: "metric-bad",
          data: () => ({ value: "not-a-number", recordedAt: "bad" }),
        },
        {
          id: "metric-2",
          data: () => ({
            label: "followers",
            value: 13,
            unit: "count",
            recordedAt: { toDate: () => recordedAt },
          }),
        },
        {
          id: "metric-bad-fields",
          data: () => ({
            label: "followers",
            value: 14,
            unit: 42,
            recordedAt: { toDate: () => { throw new Error("bad timestamp"); } },
          }),
        },
      ],
    });

    const response = await GET(
      request("http://localhost/api/builder/me/metrics?label=followers&limit=2"),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      metrics: [
        expect.objectContaining({ id: "metric-1", value: 12 }),
      ],
    });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(query.limit).toHaveBeenCalledWith(3);
  });

  it.each([
    "label=unknown",
    "limit=0",
    "limit=101",
    "since=not-a-date",
    "cursor=not-a-date",
  ])("rejects invalid metric query: %s", async (queryString) => {
    const response = await GET(request(`http://localhost/api/builder/me/metrics?${queryString}`));

    expect(response.status).toBe(400);
    expect(get).not.toHaveBeenCalled();
  });

  it("returns a generic error when metric listing fails", async () => {
    get.mockRejectedValue(new Error("Firestore unavailable"));

    const response = await GET(request());

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: "Failed to load metrics" });
  });

  it("creates a validated custom metric without caching private data", async () => {
    const response = await POST(
      postRequest({
        label: "custom",
        customLabel: "Weekly active builders",
        value: 42,
        unit: "count",
        projectId: "project-1",
        recordedAt: "2026-08-25T12:00:00.000Z",
      }),
    );

    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({
        builderId: "builder-1",
        label: "custom",
        customLabel: "Weekly active builders",
        value: 42,
        unit: "count",
        projectId: "project-1",
        source: "manual",
      }),
    );
  });

  it.each([
    "not-json",
    JSON.stringify({ label: "custom", value: 1, unit: "count" }),
    JSON.stringify({ label: "followers", value: -1, unit: "count" }),
    JSON.stringify({ label: "followers", value: 1, unit: "invalid" }),
    JSON.stringify({ label: "followers", value: 1, unit: "count", unknown: true }),
    JSON.stringify({ label: "followers", value: 1, unit: "count", recordedAt: "bad" }),
  ])("rejects invalid metric input: %s", async (body) => {
    const response = await POST(rawPostRequest(body));

    expect(response.status).toBe(400);
    expect(add).not.toHaveBeenCalled();
  });

  it("returns a generic error when metric creation fails", async () => {
    add.mockRejectedValue(new Error("Firestore unavailable"));

    const response = await POST(
      postRequest({ label: "followers", value: 1, unit: "count" }),
    );

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: "Failed to save metric" });
  });
});
