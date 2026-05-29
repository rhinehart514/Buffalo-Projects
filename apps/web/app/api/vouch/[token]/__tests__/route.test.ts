import { describe, expect, it, vi, beforeEach } from "vitest";

const {
  mockGetBuilder,
  mockGetVouchByToken,
  mockRedeemVouch,
  mockGetProject,
  mockTokenGet,
  mockTokenSet,
} = vi.hoisted(() => ({
  mockGetBuilder: vi.fn(),
  mockGetVouchByToken: vi.fn(),
  mockRedeemVouch: vi.fn(),
  mockGetProject: vi.fn(),
  mockTokenGet: vi.fn(),
  mockTokenSet: vi.fn(),
}));

vi.mock("@/services/domainService", () => ({
  getBuilder: mockGetBuilder,
  getVouchByToken: mockGetVouchByToken,
  redeemVouch: mockRedeemVouch,
}));

vi.mock("@/services/projectService", () => ({
  getProject: mockGetProject,
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: vi.fn(() => ({
      doc: vi.fn(() => ({
        get: mockTokenGet,
        set: mockTokenSet,
      })),
    })),
  },
}));

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: vi.fn(() => "SERVER_TIMESTAMP"),
  },
}));

vi.mock("@/utils/logger", () => ({
  logger: {
    error: vi.fn(),
  },
}));

import { GET, POST } from "../route";

const params = { params: Promise.resolve({ token: "vouch-token" }) };

describe("/api/vouch/[token]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetBuilder.mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
      avatarUrl: "https://example.com/avatar.png",
    });
    mockGetProject.mockResolvedValue({ id: "project-1", title: "Launch Kit" });
    mockTokenGet.mockResolvedValue({
      exists: true,
      data: () => ({
        note: "Witness for Launch Kit: shipped the onboarding prototype",
        expiresAt: { toDate: () => new Date(Date.now() + 86_400_000) },
      }),
    });
  });

  it("returns the witness request note for an active project vouch", async () => {
    mockGetVouchByToken.mockResolvedValue({
      id: "vouch-1",
      builderId: "builder-1",
      projectId: "project-1",
      completedAt: null,
    });

    const res = await GET(new Request("http://test.local"), params);
    const body = (await res.json()) as {
      builderName?: string;
      projectName?: string;
      witnessNote?: string;
    };

    expect(res.status).toBe(200);
    expect(body.builderName).toBe("Jordan Builder");
    expect(body.projectName).toBe("Launch Kit");
    expect(body.witnessNote).toBe(
      "Witness for Launch Kit: shipped the onboarding prototype",
    );
  });

  it("returns expired when the vouch token is past its expiry", async () => {
    mockGetVouchByToken.mockResolvedValue({
      id: "vouch-1",
      builderId: "builder-1",
      projectId: "project-1",
      completedAt: null,
    });
    mockTokenGet.mockResolvedValue({
      exists: true,
      data: () => ({
        expiresAt: { toDate: () => new Date(Date.now() - 1_000) },
      }),
    });

    const res = await GET(new Request("http://test.local"), params);
    const body = (await res.json()) as {
      reason?: string;
      projectName?: string;
    };

    expect(res.status).toBe(410);
    expect(body.reason).toBe("expired");
    expect(body.projectName).toBe("Launch Kit");
  });

  it("blocks submission when the vouch token is expired", async () => {
    mockGetVouchByToken.mockResolvedValue({
      id: "vouch-1",
      builderId: "builder-1",
      projectId: "project-1",
      completedAt: null,
    });
    mockTokenGet.mockResolvedValue({
      exists: true,
      data: () => ({
        expiresAt: { toDate: () => new Date(Date.now() - 1_000) },
      }),
    });

    const res = await POST(
      new Request("http://test.local", {
        method: "POST",
        body: JSON.stringify({
          authorName: "Alex",
          authorRole: "Mentor",
          relationship: "Mentor",
          contribution: "Shipped a useful project.",
          outcome: "The team could verify real progress.",
        }),
      }),
      params,
    );
    const body = (await res.json()) as { reason?: string };

    expect(res.status).toBe(410);
    expect(body.reason).toBe("expired");
    expect(mockRedeemVouch).not.toHaveBeenCalled();
  });

  it("redeems the vouch atomically after a successful submission", async () => {
    mockGetVouchByToken.mockResolvedValue({
      id: "vouch-1",
      builderId: "builder-1",
      projectId: "project-1",
      completedAt: null,
    });
    mockRedeemVouch.mockResolvedValue({ ok: true });

    const res = await POST(
      new Request("http://test.local", {
        method: "POST",
        body: JSON.stringify({
          authorName: "Alex",
          authorRole: "Mentor",
          relationship: "Mentor",
          contribution: "Shipped a useful project.",
          outcome: "The team could verify real progress.",
        }),
      }),
      params,
    );
    const body = (await res.json()) as { success?: boolean };

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(mockRedeemVouch).toHaveBeenCalledWith("vouch-token", "vouch-1", {
      authorName: "Alex",
      authorRole: "Mentor",
      text: "Shipped a useful project.\n\nThe team could verify real progress.",
      relationship: "Mentor",
      contribution: "Shipped a useful project.",
      outcome: "The team could verify real progress.",
    });
  });

  it("rejects a double-submission when redemption lost the race", async () => {
    mockGetVouchByToken.mockResolvedValue({
      id: "vouch-1",
      builderId: "builder-1",
      projectId: "project-1",
      completedAt: null,
    });
    mockRedeemVouch.mockResolvedValue({
      ok: false,
      reason: "already_redeemed",
    });

    const res = await POST(
      new Request("http://test.local", {
        method: "POST",
        body: JSON.stringify({
          authorName: "Alex",
          authorRole: "Mentor",
          relationship: "Mentor",
          contribution: "Shipped a useful project.",
          outcome: "The team could verify real progress.",
        }),
      }),
      params,
    );
    const body = (await res.json()) as { reason?: string };

    expect(res.status).toBe(400);
    expect(body.reason).toBe("already_submitted");
  });
});
