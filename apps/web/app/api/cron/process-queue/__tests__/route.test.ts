import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Hoisted mocks ────────────────────────────────────────────────────
const { mockIsAuthorizedCron, mockDrainOnce, mockHandleNormalizeJob } =
  vi.hoisted(() => ({
    mockIsAuthorizedCron: vi.fn(() => true),
    mockDrainOnce: vi.fn(async () => ({ processed: 0, failed: 0 })),
    mockHandleNormalizeJob: vi.fn(async () => {}),
  }));

vi.mock("@/lib/cronAuth", () => ({
  isAuthorizedCron: mockIsAuthorizedCron,
}));

vi.mock("@/services/queue", () => ({
  drainOnce: mockDrainOnce,
}));

vi.mock("@/services/normalizationService", () => ({
  handleNormalizeJob: mockHandleNormalizeJob,
}));

vi.mock("@/utils/logger", () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

// ── Import under test ────────────────────────────────────────────────
import { POST } from "../route";

// ── Helpers ──────────────────────────────────────────────────────────
function createMockRequest(): Request {
  return new Request("http://localhost/api/cron/process-queue", {
    method: "POST",
  });
}

// ── Tests ────────────────────────────────────────────────────────────
describe("POST /api/cron/process-queue", () => {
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

  it("calls drainOnce with correct topic and options", async () => {
    mockDrainOnce.mockResolvedValue({ processed: 5, failed: 0 });

    const response = await POST(createMockRequest());
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(mockDrainOnce).toHaveBeenCalledWith(
      "evidence.normalize",
      expect.any(Function),
      { maxJobs: 25, deadlineMs: 50_000 },
    );
  });

  it("returns queue drain results in response", async () => {
    mockDrainOnce.mockResolvedValue({ processed: 10, failed: 2 });

    const response = await POST(createMockRequest());
    const json = await response.json();

    expect(json.ok).toBe(true);
    expect(json.topics["evidence.normalize"]).toEqual({
      processed: 10,
      failed: 2,
    });
  });

  it("returns 500 when drain fails", async () => {
    mockDrainOnce.mockRejectedValue(new Error("Firestore unavailable"));

    const response = await POST(createMockRequest());
    const json = await response.json();

    expect(response.status).toBe(500);
    expect(json.error).toBe("Queue drain failed");
    expect(json.code).toBe("QUEUE_DRAIN_FAILED");
  });

  it("processes multiple jobs successfully", async () => {
    mockDrainOnce.mockResolvedValue({ processed: 25, failed: 0 });

    const response = await POST(createMockRequest());
    const json = await response.json();

    expect(json.ok).toBe(true);
    expect(json.topics["evidence.normalize"].processed).toBe(25);
  });
});
