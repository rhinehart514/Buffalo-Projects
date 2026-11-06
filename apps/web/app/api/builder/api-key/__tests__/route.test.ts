import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/builders/requestAuth", () => ({
  verifyBuilderSubject: vi.fn(),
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

import { POST } from "../route";

import { verifyBuilderSubject } from "@/builders/requestAuth";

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
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    mockGet.mockResolvedValue({ exists: true });
    mockUpdate.mockResolvedValue(undefined);
  });

  it("creates a one-time API key and stores only its hash", async () => {
    const response = await POST(request());
    // SAFETY: the route's private response contract contains the one-time key and ISO expiry.
    const data = (await response.json()) as {
      apiKey?: string;
      expiresAt?: string;
    };

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(data.apiKey).toMatch(/^bp_[a-f0-9]{32}$/);
    expect(mockDoc).toHaveBeenCalledWith("builder-1");
    expect(mockUpdate).toHaveBeenCalledWith({
      apiKeyHash: expect.stringMatching(/^[a-f0-9]{64}$/),
      apiKeyExpiresAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    });
    // SAFETY: the update assertion above establishes the persisted value is an ISO string.
    expect(data.expiresAt).toBe(
      (mockUpdate.mock.calls[0]?.[0] as { apiKeyExpiresAt: string })
        .apiKeyExpiresAt,
    );
    const expiryMs = Date.parse(data.expiresAt ?? "");
    expect(expiryMs).toBeGreaterThan(Date.now() + 364 * 24 * 60 * 60 * 1000);
    expect(expiryMs).toBeLessThan(Date.now() + 366 * 24 * 60 * 60 * 1000);
    expect(mockUpdate).not.toHaveBeenCalledWith(
      expect.objectContaining({ apiKey: data.apiKey }),
    );
  });

  it("rejects unauthenticated requests", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(null);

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
