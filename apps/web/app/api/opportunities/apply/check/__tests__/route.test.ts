import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockApplicationGet, mockCollection } = vi.hoisted(() => {
  const mockApplicationGet = vi.fn();
  const mockCollection = vi.fn((name: string) => {
    if (name === "opportunityApplications") {
      return {
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        get: mockApplicationGet,
      };
    }
    return {};
  });
  return { mockApplicationGet, mockCollection };
});

vi.mock("@/lib/auth", () => ({
  verifyAuth: vi.fn(),
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: mockCollection,
  },
}));

vi.mock("@/utils/logger", () => ({
  logger: {
    error: vi.fn(),
  },
}));

import { GET } from "../route";
import { verifyAuth } from "@/lib/auth";

const mockUser = { uid: "builder-1", email: "builder@example.com" };

function makeGetRequest(path: string) {
  return new Request(`http://localhost${path}`, {
    headers: { Authorization: "Bearer mock-token" },
  });
}

describe("GET /api/opportunities/apply/check", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    mockApplicationGet.mockResolvedValue({ empty: true });
  });

  it("returns whether the builder has already applied", async () => {
    mockApplicationGet.mockResolvedValue({ empty: false });

    const res = await GET(
      makeGetRequest("/api/opportunities/apply/check?opportunityId=opp-1"),
    );
    const data = (await res.json()) as { applied?: boolean };

    expect(res.status).toBe(200);
    expect(data.applied).toBe(true);
  });

  it("requires opportunityId", async () => {
    const res = await GET(makeGetRequest("/api/opportunities/apply/check"));
    const data = (await res.json()) as { error?: string };

    expect(res.status).toBe(400);
    expect(data.error).toBe("opportunityId is required");
  });
});
