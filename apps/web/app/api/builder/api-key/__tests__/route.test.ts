import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  verifyAuth: vi.fn(),
}));

const { mockDoc, mockGet, mockUpdate } = vi.hoisted(() => {
  const mockGet = vi.fn();
  const mockUpdate = vi.fn();
  const mockDoc = vi.fn(() => ({
    get: mockGet,
    update: mockUpdate,
  }));

  return { mockDoc, mockGet, mockUpdate };
});

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: vi.fn(() => ({
      doc: mockDoc,
    })),
  },
}));

vi.mock("@/utils/logger", () => ({
  logger: {
    error: vi.fn(),
  },
}));

// Route unit tests shouldn't exercise the real analytics Firestore write; mock
// it to a no-op so the recordDiscoveryEvent side-effect can't affect status.
vi.mock("@/services/discoveryAnalyticsService", () => ({
  recordDiscoveryEvent: vi.fn(),
}));

import { POST } from "../route";
import { verifyAuth } from "@/lib/auth";

const mockUser = { uid: "builder-1", email: "builder@example.com" };

function request() {
  return new Request("http://localhost/api/builder/api-key", {
    method: "POST",
    headers: {
      Authorization: "Bearer mock-token",
    },
  });
}

describe("POST /api/builder/api-key", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    mockGet.mockResolvedValue({ exists: true });
    mockUpdate.mockResolvedValue(undefined);
  });

  it("creates a one-time API key and stores only its hash", async () => {
    const response = await POST(request());
    const data = (await response.json()) as { apiKey?: string };

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(data.apiKey).toMatch(/^bp_[a-f0-9]{32}$/);
    expect(mockDoc).toHaveBeenCalledWith("builder-1");
    expect(mockUpdate).toHaveBeenCalledWith({
      apiKeyHash: expect.stringMatching(/^[a-f0-9]{64}$/),
    });
    expect(mockUpdate).not.toHaveBeenCalledWith(
      expect.objectContaining({ apiKey: data.apiKey }),
    );
  });

  it("rejects unauthenticated requests", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);

    const response = await POST(request());

    expect(response.status).toBe(401);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("requires an existing builder profile", async () => {
    mockGet.mockResolvedValue({ exists: false });

    const response = await POST(request());
    const data = (await response.json()) as { error?: string };

    expect(response.status).toBe(404);
    expect(data.error).toBe("Builder profile not found");
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});
