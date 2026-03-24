import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/auth", () => ({
  verifyAuth: vi.fn(),
}));

vi.mock("@/middleware/rateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock("@/services/acceleratorService", () => ({
  getBuilder: vi.fn(),
  addComment: vi.fn(),
}));

const { mockSubmissionGet, _mockDoc, mockCollection } = vi.hoisted(() => {
  const mockSubmissionGet = vi.fn();
  const _mockDoc = vi.fn().mockReturnValue({ get: mockSubmissionGet });
  const mockCollection = vi.fn().mockReturnValue({ doc: _mockDoc });
  return { mockSubmissionGet, _mockDoc, mockCollection };
});

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: { collection: mockCollection },
  adminAuth: { verifyIdToken: vi.fn() },
}));

import { verifyAuth } from "@/lib/auth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { getBuilder, addComment } from "@/services/acceleratorService";
import { POST } from "../route";

const mockUser = { uid: "user-1" };
const mockBuilder = { uid: "user-1", name: "Jane", podId: "pod-1" };

function makePostRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/pod/comments", {
    method: "POST",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/pod/comments", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true } as any);
  });

  it("returns rate limit response when rate limited", async () => {
    const rateLimitResponse = new Response(
      JSON.stringify({ error: "Rate limited" }),
      { status: 429 },
    );
    vi.mocked(enforceApiRateLimit).mockResolvedValue({
      allowed: false,
      response: rateLimitResponse,
    } as any);

    const res = await POST(
      makePostRequest({ submissionId: "s1", text: "Great" }),
    );
    expect(res.status).toBe(429);
  });

  it("returns 401 when not authenticated", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    const res = await POST(
      makePostRequest({ submissionId: "s1", text: "Great" }),
    );
    expect(res.status).toBe(401);
  });

  it("returns 404 when builder not found", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(null);

    const res = await POST(
      makePostRequest({ submissionId: "s1", text: "Great" }),
    );
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe("Builder not found");
  });

  it("returns 400 when submissionId is missing", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(mockBuilder as any);

    const res = await POST(makePostRequest({ text: "Great" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when text is empty", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(mockBuilder as any);

    const res = await POST(makePostRequest({ submissionId: "s1", text: "  " }));
    expect(res.status).toBe(400);
  });

  it("returns 404 when submission does not exist", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(mockBuilder as any);
    mockSubmissionGet.mockResolvedValue({ exists: false });

    const res = await POST(
      makePostRequest({ submissionId: "s1", text: "Great" }),
    );
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe("Submission not found");
  });

  it("returns 403 when builder is not in the submission pod", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(mockBuilder as any);
    mockSubmissionGet.mockResolvedValue({
      exists: true,
      data: () => ({ podId: "other-pod" }),
    });

    const res = await POST(
      makePostRequest({ submissionId: "s1", text: "Great" }),
    );
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe("Not in this pod");
  });

  it("adds comment and returns 201", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue(mockBuilder as any);
    mockSubmissionGet.mockResolvedValue({
      exists: true,
      data: () => ({ podId: "pod-1" }),
    });
    vi.mocked(addComment).mockResolvedValue(undefined as any);

    const res = await POST(
      makePostRequest({ submissionId: "s1", text: "  Great work!  " }),
    );

    expect(res.status).toBe(201);
    expect((await res.json()).success).toBe(true);
    expect(vi.mocked(addComment)).toHaveBeenCalledWith(
      "s1",
      expect.objectContaining({
        authorId: "user-1",
        authorName: "Jane",
        text: "Great work!",
      }),
    );
  });

  it("returns 500 when service throws", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockRejectedValue(new Error("DB error"));

    const res = await POST(
      makePostRequest({ submissionId: "s1", text: "Great" }),
    );
    expect(res.status).toBe(500);
  });
});
