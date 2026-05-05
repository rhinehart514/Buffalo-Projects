import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockApplicationGet, mockApplicationAdd, mockCollection } = vi.hoisted(
  () => {
    const mockApplicationGet = vi.fn();
    const mockApplicationAdd = vi.fn();
    const mockCollection = vi.fn((name: string) => {
      if (name === "opportunityApplications") {
        return {
          where: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          get: mockApplicationGet,
          add: mockApplicationAdd,
        };
      }
      return {};
    });
    return { mockApplicationGet, mockApplicationAdd, mockCollection };
  },
);

vi.mock("@/lib/auth", () => ({
  verifyAuth: vi.fn(),
}));

vi.mock("@/services/acceleratorService", () => ({
  getBuilder: vi.fn(),
}));

vi.mock("@/services/opportunityService", () => ({
  getOpportunity: vi.fn(),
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

import { POST } from "../route";
import { verifyAuth } from "@/lib/auth";
import { getBuilder } from "@/services/acceleratorService";
import { getOpportunity } from "@/services/opportunityService";

const mockUser = { uid: "builder-1", email: "builder@example.com" };

function makePostRequest(body: Record<string, unknown>) {
  return new Request("http://localhost/api/opportunities/apply", {
    method: "POST",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/opportunities/apply", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getOpportunity).mockResolvedValue({
      id: "opp-1",
      title: "Builder Fellowship",
    } as any);
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
    } as any);
    mockApplicationGet.mockResolvedValue({ empty: true });
    mockApplicationAdd.mockResolvedValue({ id: "application-1" });
  });

  it("creates a tracked opportunity application for the builder", async () => {
    const res = await POST(
      makePostRequest({
        opportunityId: "opp-1",
        message:
          "Applied with Buffalo proof page: https://buffalo.test/b/jordan",
      }),
    );
    const data = (await res.json()) as {
      id?: string;
      builderHandle?: string;
      message?: string;
    };

    expect(res.status).toBe(201);
    expect(data.id).toBe("application-1");
    expect(data.builderHandle).toBe("jordan");
    expect(data.message).toBe(
      "Applied with Buffalo proof page: https://buffalo.test/b/jordan",
    );
    expect(mockApplicationAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        opportunityId: "opp-1",
        builderId: "builder-1",
        builderHandle: "jordan",
        builderName: "Jordan Builder",
        status: "pending",
      }),
    );
  });

  it("rejects duplicate applications", async () => {
    mockApplicationGet.mockResolvedValue({ empty: false });

    const res = await POST(makePostRequest({ opportunityId: "opp-1" }));
    const data = (await res.json()) as { error?: string };

    expect(res.status).toBe(409);
    expect(data.error).toBe("You have already applied to this opportunity");
    expect(mockApplicationAdd).not.toHaveBeenCalled();
  });
});
