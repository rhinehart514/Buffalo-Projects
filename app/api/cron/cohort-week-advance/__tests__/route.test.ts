import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Hoisted mocks ────────────────────────────────────────────────────
const { mockAdminDb, mockIsAuthorizedCron, mockBatch } = vi.hoisted(() => {
  const _mockBatch = {
    update: vi.fn(),
    commit: vi.fn(async () => {}),
  };

  let _cohortsSnap: any = { docs: [] };
  let _buildersSnap: any = { docs: [] };

  const _mockAdminDb = {
    collection: vi.fn((name: string) => {
      if (name === "cohorts") {
        return {
          where: vi.fn(() => ({
            get: async () => _cohortsSnap,
          })),
        };
      }
      if (name === "builders") {
        return {
          where: vi.fn(() => ({
            where: vi.fn(() => ({
              get: async () => _buildersSnap,
            })),
          })),
        };
      }
      return {};
    }),
    batch: () => _mockBatch,
  };

  return {
    mockAdminDb: _mockAdminDb,
    mockIsAuthorizedCron: vi.fn(() => true),
    mockBatch: _mockBatch,
    setCohortsSnap: (s: any) => {
      _cohortsSnap = s;
    },
    setBuildersSnap: (s: any) => {
      _buildersSnap = s;
    },
  };
});

vi.mock("@/lib/cronAuth", () => ({
  isAuthorizedCron: mockIsAuthorizedCron,
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: mockAdminDb,
}));

vi.mock("@/utils/logger", () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

// ── Import under test ────────────────────────────────────────────────
import { POST } from "../route";

// ── Helpers ──────────────────────────────────────────────────────────
function makeCohortDoc(id: string, startDate: Date, status: string = "active") {
  return {
    id,
    data: () => ({
      status,
      startDate: { toDate: () => startDate },
    }),
  };
}

function makeBuilderDoc(id: string, currentWeek: number) {
  return {
    id,
    ref: { id },
    data: () => ({
      currentWeek,
      mode: "cohort",
    }),
  };
}

function createMockRequest(): Request {
  return new Request("http://localhost/api/cron/cohort-week-advance", {
    method: "POST",
  });
}

// ── Tests ────────────────────────────────────────────────────────────
describe("POST /api/cron/cohort-week-advance", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsAuthorizedCron.mockReturnValue(true);
  });

  it("returns 401 when not authorized", async () => {
    mockIsAuthorizedCron.mockReturnValue(false);

    const response = await POST(createMockRequest());
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.error).toBe("Unauthorized");
  });

  it("returns ok: true with empty results when no active cohorts", async () => {
    // Mock empty cohorts
    mockAdminDb.collection = vi.fn(() => ({
      where: vi.fn(() => ({
        get: async () => ({ docs: [] }),
      })),
    }));

    const response = await POST(createMockRequest());
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.cohortsProcessed).toBe(0);
    expect(json.totalBuildersAdvanced).toBe(0);
  });

  it("calculates correct week number for cohort started 1 day ago", async () => {
    const oneDayAgo = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);

    let _capturedWhere: any = null;
    mockAdminDb.collection = vi.fn((name: string) => {
      if (name === "cohorts") {
        return {
          where: vi.fn(() => ({
            get: async () => ({ docs: [makeCohortDoc("cohort-1", oneDayAgo)] }),
          })),
        };
      }
      if (name === "builders") {
        return {
          where: vi.fn((field, op, val) => {
            _capturedWhere = { field, op, val };
            return {
              where: vi.fn(() => ({
                get: async () => ({
                  docs: [makeBuilderDoc("builder-1", 0)],
                }),
              })),
            };
          }),
        };
      }
      return {};
    });

    const response = await POST(createMockRequest());
    const json = await response.json();

    expect(json.ok).toBe(true);
    expect(json.results[0].calculatedWeek).toBe(1); // First week
    expect(mockBatch.update).toHaveBeenCalled();
    expect(mockBatch.commit).toHaveBeenCalled();
  });

  it("calculates correct week number for cohort started 10 days ago", async () => {
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);

    mockAdminDb.collection = vi.fn((name: string) => {
      if (name === "cohorts") {
        return {
          where: vi.fn(() => ({
            get: async () => ({
              docs: [makeCohortDoc("cohort-1", tenDaysAgo)],
            }),
          })),
        };
      }
      if (name === "builders") {
        return {
          where: vi.fn(() => ({
            where: vi.fn(() => ({
              get: async () => ({
                docs: [makeBuilderDoc("builder-1", 1)],
              }),
            })),
          })),
        };
      }
      return {};
    });

    const response = await POST(createMockRequest());
    const json = await response.json();

    expect(json.ok).toBe(true);
    expect(json.results[0].calculatedWeek).toBe(2); // Second week (10 days / 7 = 1.4, ceil = 2)
  });

  it("clamps week to max of 5", async () => {
    const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);

    mockAdminDb.collection = vi.fn((name: string) => {
      if (name === "cohorts") {
        return {
          where: vi.fn(() => ({
            get: async () => ({
              docs: [makeCohortDoc("cohort-1", sixtyDaysAgo)],
            }),
          })),
        };
      }
      if (name === "builders") {
        return {
          where: vi.fn(() => ({
            where: vi.fn(() => ({
              get: async () => ({
                docs: [makeBuilderDoc("builder-1", 4)],
              }),
            })),
          })),
        };
      }
      return {};
    });

    const response = await POST(createMockRequest());
    const json = await response.json();

    expect(json.results[0].calculatedWeek).toBe(5); // Clamped to max 5
  });

  it("does not update builders already at correct week", async () => {
    const oneDayAgo = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);

    mockAdminDb.collection = vi.fn((name: string) => {
      if (name === "cohorts") {
        return {
          where: vi.fn(() => ({
            get: async () => ({ docs: [makeCohortDoc("cohort-1", oneDayAgo)] }),
          })),
        };
      }
      if (name === "builders") {
        return {
          where: vi.fn(() => ({
            where: vi.fn(() => ({
              get: async () => ({
                docs: [makeBuilderDoc("builder-1", 1)], // Already at week 1
              }),
            })),
          })),
        };
      }
      return {};
    });

    mockBatch.update.mockClear();
    mockBatch.commit.mockClear();

    const response = await POST(createMockRequest());
    const json = await response.json();

    expect(json.ok).toBe(true);
    expect(json.results[0].buildersAdvanced).toBe(0);
    expect(mockBatch.update).not.toHaveBeenCalled();
  });
});
