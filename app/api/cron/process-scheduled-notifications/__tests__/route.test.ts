import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Hoisted mocks ────────────────────────────────────────────────────
const { mockIsAuthorizedCron, mockProcessScheduledNotifications } = vi.hoisted(
  () => ({
    mockIsAuthorizedCron: vi.fn(() => true),
    mockProcessScheduledNotifications: vi.fn(async () => ({
      processed: 0,
      sent: 0,
      failed: 0,
    })),
  }),
);

vi.mock("@/lib/cronAuth", () => ({
  isAuthorizedCron: mockIsAuthorizedCron,
}));

vi.mock("@/services/outboundNotificationService", () => ({
  processScheduledNotifications: mockProcessScheduledNotifications,
}));

vi.mock("@/utils/logger", () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

// ── Import under test ────────────────────────────────────────────────
import { POST } from "../route";

// ── Helpers ──────────────────────────────────────────────────────────
function createMockRequest(): Request {
  return new Request(
    "http://localhost/api/cron/process-scheduled-notifications",
    {
      method: "POST",
    },
  );
}

// ── Tests ────────────────────────────────────────────────────────────
describe("POST /api/cron/process-scheduled-notifications", () => {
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

  it("calls processScheduledNotifications and returns stats", async () => {
    mockProcessScheduledNotifications.mockResolvedValue({
      processed: 5,
      sent: 4,
      failed: 1,
    });

    const response = await POST(createMockRequest());
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.stats).toEqual({
      processed: 5,
      sent: 4,
      failed: 1,
    });
    expect(mockProcessScheduledNotifications).toHaveBeenCalled();
  });

  it("returns ok with zero stats when no notifications pending", async () => {
    mockProcessScheduledNotifications.mockResolvedValue({
      processed: 0,
      sent: 0,
      failed: 0,
    });

    const response = await POST(createMockRequest());
    const json = await response.json();

    expect(json.ok).toBe(true);
    expect(json.stats.processed).toBe(0);
  });

  it("returns 500 when processing fails", async () => {
    mockProcessScheduledNotifications.mockRejectedValue(
      new Error("Email service unavailable"),
    );

    const response = await POST(createMockRequest());
    const json = await response.json();

    expect(response.status).toBe(500);
    expect(json.error).toBe("Processing failed");
    expect(json.code).toBe("SCHEDULED_NOTIFICATION_FAILED");
  });
});
