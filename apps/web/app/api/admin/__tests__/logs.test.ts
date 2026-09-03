import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/adminAuth", () => ({
  verifyAdmin: vi.fn(),
}));

const { mockCollection, query } = vi.hoisted(() => {
  const query = {
    orderBy: vi.fn(),
    limit: vi.fn(),
    where: vi.fn(),
    startAfter: vi.fn(),
    get: vi.fn(),
  };
  query.orderBy.mockReturnValue(query);
  query.limit.mockReturnValue(query);
  query.where.mockReturnValue(query);
  query.startAfter.mockReturnValue(query);

  return {
    mockCollection: vi.fn().mockReturnValue(query),
    query,
  };
});

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: { collection: mockCollection },
  adminAuth: { verifyIdToken: vi.fn() },
}));

import { verifyAdmin } from "@/lib/adminAuth";
import { logger } from "@/utils/logger";
import { GET } from "../logs/route";

const loggerError = vi.spyOn(logger, "error").mockImplementation(() => {});

const mockAdmin = { uid: "admin-1", email: "admin@test.com" };

function makeRequest(params = ""): Request {
  return new Request(`http://localhost/api/admin/logs${params}`, {
    method: "GET",
    headers: { Authorization: "Bearer mock-token" },
  });
}

function makeDoc(id: string, data: Record<string, unknown>) {
  return { id, data: () => data };
}

describe("GET /api/admin/logs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    query.orderBy.mockReturnValue(query);
    query.limit.mockReturnValue(query);
    query.where.mockReturnValue(query);
    query.startAfter.mockReturnValue(query);
  });

  it("returns 403 when not admin", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(null);

    const res = await GET(makeRequest());

    expect(res.status).toBe(403);
    expect(mockCollection).not.toHaveBeenCalled();
  });

  it("rejects invalid category filters", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as never);

    const res = await GET(makeRequest("?category=metrics"));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toBe("Invalid category");
  });

  it("returns paginated system logs", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as never);
    query.get.mockResolvedValue({
      docs: [
        makeDoc("log-1", {
          category: "cron",
          level: "info",
          message: "cron completed",
          context: { processed: 3 },
          createdAt: {
            toDate: () => new Date("2026-05-08T16:00:00.000Z"),
          },
        }),
      ],
    });

    const res = await GET(makeRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(mockCollection).toHaveBeenCalledWith("systemLogs");
    expect(query.orderBy).toHaveBeenCalledWith("createdAt", "desc");
    expect(query.limit).toHaveBeenCalledWith(51);
    expect(data.data.logs).toEqual([
      {
        id: "log-1",
        category: "cron",
        level: "info",
        message: "cron completed",
        context: { processed: 3 },
        createdAt: "2026-05-08T16:00:00.000Z",
      },
    ]);
    expect(data.data.nextCursor).toBeNull();
  });

  it("applies category and cursor filters", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as never);
    query.get.mockResolvedValue({ docs: [] });

    const res = await GET(
      makeRequest("?category=webhook&cursor=2026-05-08T15:00:00.000Z"),
    );

    expect(res.status).toBe(200);
    expect(query.where).toHaveBeenCalledWith("category", "==", "webhook");
    expect(query.startAfter).toHaveBeenCalledWith(
      new Date("2026-05-08T15:00:00.000Z"),
    );
    expect(await res.json()).toEqual({
      ok: true,
      data: { logs: [], nextCursor: null },
    });
  });

  it("returns a retryable failure when system log persistence is unavailable", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as never);
    const persistenceError = new Error("missing index or collection");
    query.get.mockRejectedValue(persistenceError);

    const res = await GET(makeRequest());
    const data = await res.json();

    expect(res.status).toBe(503);
    expect(data).toEqual({
      ok: false,
      error: "Logs temporarily unavailable",
      retryable: true,
    });
    expect(loggerError).toHaveBeenCalledWith("Error querying system logs:", {
      category: "all",
      hasCursor: false,
      error: persistenceError,
    });
  });
});
