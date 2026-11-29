import { describe, expect, it, vi, beforeEach } from "vitest";

const {
  mockGetBuilder,
  mockGetVouchByToken,
  mockGetVouchTokenState,
  mockIsCanonicalVouchTokenPair,
  mockRedeemVouch,
  mockGetProjectById,
  mockTokenGet,
  mockTokenSet,
  mockEnforce,
  mockVerifyIdToken,
  rateLimitedResponse,
} = vi.hoisted(() => ({
  mockGetBuilder: vi.fn(),
  mockGetVouchByToken: vi.fn(),
  mockGetVouchTokenState: vi.fn(),
  mockIsCanonicalVouchTokenPair: vi.fn(),
  mockRedeemVouch: vi.fn(),
  mockGetProjectById: vi.fn(),
  mockTokenGet: vi.fn(),
  mockTokenSet: vi.fn(),
  mockEnforce: vi.fn(),
  mockVerifyIdToken: vi.fn(),
  rateLimitedResponse: Response.json(
    { error: "Too many requests", code: "RATE_LIMITED" },
    { status: 429 },
  ),
}));

vi.mock("@/builders/service", () => ({
  getBuilder: mockGetBuilder,
}));

vi.mock("@/vouches/vouchService", () => ({
  getVouchByToken: mockGetVouchByToken,
  getVouchTokenState: mockGetVouchTokenState,
  isCanonicalVouchTokenPair: mockIsCanonicalVouchTokenPair,
  redeemVouch: mockRedeemVouch,
}));

vi.mock("@/projects/repository", () => ({
  getProjectById: mockGetProjectById,
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminAuth: { verifyIdToken: mockVerifyIdToken },
  adminDb: {
    collection: vi.fn(() => ({
      doc: vi.fn(() => ({
        get: mockTokenGet,
        set: mockTokenSet,
      })),
    })),
  },
}));

vi.mock("@/lib/http/rateLimit", () => ({
  enforce: mockEnforce,
  ipIdentifier: vi.fn(() => "ip:1.2.3.4"),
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

function validSubmission(overrides: Record<string, unknown> = {}) {
  return {
    authorName: "Alex",
    authorRole: "Mentor",
    relationship: "Mentor",
    contribution: "Shipped a useful project.",
    outcome: "The team could verify real progress.",
    ...overrides,
  };
}

describe("/api/vouch/[token]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockEnforce.mockResolvedValue(null);
    mockIsCanonicalVouchTokenPair.mockReturnValue(true);
    mockGetBuilder.mockResolvedValue({
      uid: "builder-1",
      name: "Jordan Builder",
      handle: "jordan",
      avatarUrl: "https://example.com/avatar.png",
    });
    mockGetProjectById.mockResolvedValue({
      id: "project-1",
      title: "Launch Kit",
    });
    mockTokenGet.mockResolvedValue({
      exists: true,
      data: () => ({
        vouchId: "vouch-1",
        note: "Witness for Launch Kit: shipped the onboarding prototype",
        expiresAt: { toDate: () => new Date(Date.now() + 86_400_000) },
      }),
    });
    mockGetVouchTokenState.mockImplementation(async (_token, vouch) => {
      const snapshot = await mockTokenGet();
      if (!snapshot.exists) {
        return { state: "missing" };
      }
      const data = snapshot.data();
      if (!mockIsCanonicalVouchTokenPair(_token, vouch, data)) {
        return { state: "missing" };
      }
      const note = typeof data.note === "string" ? data.note : undefined;
      if (data.revokedAt) {
        return { state: "revoked", note };
      }
      if (data.redeemed === true || data.redeemedVouchId) {
        return {
          state: "redeemed",
          note,
          redeemedVouchId: data.redeemedVouchId,
        };
      }
      const expiresAt = data.expiresAt?.toDate?.();
      if (!(expiresAt instanceof Date) || expiresAt.getTime() <= Date.now()) {
        return { state: "expired", note };
      }
      return { state: "active", note };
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
    expect(mockGetProjectById).toHaveBeenCalledWith("builder-1", "project-1");
    expect(mockEnforce).toHaveBeenCalledWith(
      "api.vouch-read-public",
      "ip:1.2.3.4",
    );
  });

  it("resolves a co-owned Project through the requester Builder identity", async () => {
    mockGetVouchByToken.mockResolvedValue({
      id: "vouch-1",
      builderId: "co-owner",
      projectId: "shared-project",
      completedAt: null,
    });
    mockGetBuilder.mockResolvedValue({
      uid: "co-owner",
      name: "Casey Co-owner",
      handle: "casey",
    });
    mockGetProjectById.mockResolvedValue({
      id: "shared-project",
      builderId: "storage-owner",
      title: "Shared Launch Kit",
    });

    const response = await GET(new Request("http://test.local"), params);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual(
      expect.objectContaining({
        builderName: "Casey Co-owner",
        projectName: "Shared Launch Kit",
        publicPageUrl: "/b/casey/shared-project",
      }),
    );
    expect(mockGetProjectById).toHaveBeenCalledWith(
      "co-owner",
      "shared-project",
    );
  });

  it.each(["suspended", "deleted", "disabled"])(
    "does not preview a vouch for a %s Builder",
    async (status) => {
      mockGetVouchByToken.mockResolvedValue({
        id: "vouch-1",
        builderId: "builder-1",
        projectId: "project-1",
        completedAt: null,
      });
      mockGetBuilder.mockResolvedValue({
        uid: "builder-1",
        name: "Private target",
        handle: "private-target",
        status,
      });

      const res = await GET(new Request("http://test.local"), params);
      const body = (await res.json()) as Record<string, unknown>;

      expect(res.status).toBe(404);
      expect(body).toEqual({ error: "Vouch not found", reason: "missing" });
      expect(JSON.stringify(body)).not.toContain("Private target");
      expect(mockGetProjectById).not.toHaveBeenCalled();
      expect(mockTokenGet).toHaveBeenCalledOnce();
    },
  );

  it("rate-limits public vouch reads before hitting Firebase", async () => {
    mockEnforce.mockResolvedValueOnce(rateLimitedResponse);

    const res = await GET(new Request("http://test.local"), params);

    expect(res.status).toBe(429);
    expect(mockGetVouchByToken).not.toHaveBeenCalled();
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
        vouchId: "vouch-1",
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

  it("fails closed when the vouch token expiry is malformed", async () => {
    mockGetVouchByToken.mockResolvedValue({
      id: "vouch-1",
      builderId: "builder-1",
      projectId: "project-1",
      completedAt: null,
    });
    mockTokenGet.mockResolvedValue({
      exists: true,
      data: () => ({ vouchId: "vouch-1", expiresAt: "not-a-date" }),
    });

    const res = await GET(new Request("http://test.local"), params);
    const body = (await res.json()) as { reason?: string };

    expect(res.status).toBe(410);
    expect(body.reason).toBe("expired");
  });

  it("fails closed when the token document belongs to another vouch", async () => {
    mockGetVouchByToken.mockResolvedValue({
      id: "vouch-1",
      builderId: "builder-1",
      projectId: "project-1",
      completedAt: null,
    });
    mockTokenGet.mockResolvedValue({
      exists: true,
      data: () => ({
        vouchId: "another-vouch",
        expiresAt: { toDate: () => new Date(Date.now() + 86_400_000) },
      }),
    });
    mockIsCanonicalVouchTokenPair.mockReturnValueOnce(false);

    const res = await GET(new Request("http://test.local"), params);
    const body = (await res.json()) as { reason?: string };

    expect(res.status).toBe(404);
    expect(body.reason).toBe("missing");
  });

  it("does not reveal Builder, Project, or note context for a non-canonical pair", async () => {
    const vouch = {
      id: "vouch-1",
      builderId: "builder-1",
      projectId: "project-1",
      token: "vouch-token",
      completedAt: null,
    };
    mockGetVouchByToken.mockResolvedValue(vouch);
    mockIsCanonicalVouchTokenPair.mockReturnValueOnce(false);

    const response = await GET(new Request("http://test.local"), params);

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Vouch link not found",
      reason: "missing",
    });
    expect(mockGetBuilder).not.toHaveBeenCalled();
    expect(mockGetProjectById).not.toHaveBeenCalled();
    expect(mockIsCanonicalVouchTokenPair).toHaveBeenCalledWith(
      "vouch-token",
      vouch,
      expect.objectContaining({ vouchId: "vouch-1" }),
    );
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
        vouchId: "vouch-1",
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
    expect(mockEnforce).toHaveBeenCalledWith("api.vouch-public", "ip:1.2.3.4");
  });

  it("blocks a revoked vouch token", async () => {
    mockGetVouchByToken.mockResolvedValue({
      id: "vouch-1",
      builderId: "builder-1",
      projectId: "project-1",
      completedAt: null,
    });
    mockTokenGet.mockResolvedValue({
      exists: true,
      data: () => ({
        vouchId: "vouch-1",
        revokedAt: { toDate: () => new Date() },
        redeemed: true,
      }),
    });

    const res = await POST(
      new Request("http://test.local", {
        method: "POST",
        body: JSON.stringify({
          authorName: "Alex",
          relationship: "Mentor",
          contribution: "Shipped a useful project.",
        }),
      }),
      params,
    );
    const body = (await res.json()) as { reason?: string };

    expect(res.status).toBe(410);
    expect(body.reason).toBe("revoked");
    expect(mockRedeemVouch).not.toHaveBeenCalled();
  });

  it("rate-limits public vouch submissions before hitting Firebase", async () => {
    mockEnforce.mockResolvedValueOnce(rateLimitedResponse);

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

    expect(res.status).toBe(429);
    expect(mockGetVouchByToken).not.toHaveBeenCalled();
  });

  it("redeems the vouch atomically after a successful submission", async () => {
    mockGetVouchByToken.mockResolvedValue({
      id: "vouch-1",
      builderId: "builder-1",
      projectId: "project-1",
      completedAt: null,
    });
    mockRedeemVouch.mockResolvedValue({
      ok: true,
      takeBackSecret: "secret-1",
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

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({
      success: true,
      takeBackPath: "/vouch/take-back/secret-1",
    });
    expect(mockRedeemVouch).toHaveBeenCalledWith("vouch-token", "vouch-1", {
      authorName: "Alex",
      authorRole: "Mentor",
      text: "Shipped a useful project.\n\nThe team could verify real progress.",
      relationship: "Mentor",
      contribution: "Shipped a useful project.",
      outcome: "The team could verify real progress.",
    });
  });

  it("refuses a Builder vouching for themselves from their own session", async () => {
    mockGetVouchByToken.mockResolvedValue({
      id: "vouch-1",
      builderId: "builder-1",
      projectId: "project-1",
      completedAt: null,
    });
    mockVerifyIdToken.mockResolvedValue({ uid: "builder-1" });

    const res = await POST(
      new Request("http://test.local", {
        method: "POST",
        headers: { Authorization: "Bearer self-token" },
        body: JSON.stringify(validSubmission()),
      }),
      params,
    );

    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toMatchObject({ reason: "self_vouch" });
    expect(mockRedeemVouch).not.toHaveBeenCalled();
  });

  it("refuses a co-owner of the vouched project, who is also its author", async () => {
    mockGetVouchByToken.mockResolvedValue({
      id: "vouch-1",
      builderId: "builder-1",
      projectId: "project-1",
      completedAt: null,
    });
    mockGetProjectById.mockResolvedValue({ coOwnerIds: ["partner-1"] });
    mockVerifyIdToken.mockResolvedValue({ uid: "partner-1" });

    const res = await POST(
      new Request("http://test.local", {
        method: "POST",
        headers: { Authorization: "Bearer partner-token" },
        body: JSON.stringify(validSubmission()),
      }),
      params,
    );

    expect(res.status).toBe(403);
    expect(mockRedeemVouch).not.toHaveBeenCalled();
  });

  it("lets another signed-in person redeem", async () => {
    mockGetVouchByToken.mockResolvedValue({
      id: "vouch-1",
      builderId: "builder-1",
      projectId: "project-1",
      completedAt: null,
    });
    mockVerifyIdToken.mockResolvedValue({ uid: "mentor-1" });
    mockRedeemVouch.mockResolvedValue({
      ok: true,
      takeBackSecret: "secret-1",
    });

    const res = await POST(
      new Request("http://test.local", {
        method: "POST",
        headers: { Authorization: "Bearer mentor-token" },
        body: JSON.stringify(validSubmission()),
      }),
      params,
    );

    expect(res.status).toBe(200);
    expect(mockRedeemVouch).toHaveBeenCalled();
  });

  it("stores an omitted role as null instead of an invalid empty string", async () => {
    mockGetVouchByToken.mockResolvedValue({
      id: "vouch-1",
      builderId: "builder-1",
      projectId: "project-1",
      completedAt: null,
    });
    mockRedeemVouch.mockResolvedValue({
      ok: true,
      takeBackSecret: "secret-1",
    });

    const res = await POST(
      new Request("http://test.local", {
        method: "POST",
        body: JSON.stringify({
          authorName: "Alex",
          relationship: "Mentor",
          contribution: "Shipped a useful project.",
        }),
      }),
      params,
    );

    expect(res.status).toBe(200);
    expect(mockRedeemVouch).toHaveBeenCalledWith("vouch-token", "vouch-1", {
      authorName: "Alex",
      authorRole: null,
      text: "Shipped a useful project.",
      relationship: "Mentor",
      contribution: "Shipped a useful project.",
    });
  });

  it("trims fields, normalizes blank optionals, and bounds an explicit text override", async () => {
    mockGetVouchByToken.mockResolvedValue({
      id: "vouch-1",
      builderId: "builder-1",
      projectId: "project-1",
      completedAt: null,
    });
    mockRedeemVouch.mockResolvedValue({
      ok: true,
      takeBackSecret: "secret-1",
    });

    const response = await POST(
      new Request("http://test.local", {
        method: "POST",
        body: JSON.stringify({
          authorName: "  Alex  ",
          authorRole: "   ",
          relationship: "  Mentor  ",
          contribution: "  Shipped a useful project.  ",
          outcome: "   ",
          text: "  I directly observed this work.  ",
        }),
      }),
      params,
    );

    expect(response.status).toBe(200);
    expect(mockRedeemVouch).toHaveBeenCalledWith("vouch-token", "vouch-1", {
      authorName: "Alex",
      authorRole: null,
      relationship: "Mentor",
      contribution: "Shipped a useful project.",
      text: "I directly observed this work.",
    });
  });

  it.each([
    ["authorName", 101],
    ["authorRole", 101],
    ["relationship", 101],
    ["contribution", 201],
    ["outcome", 301],
    ["text", 601],
  ])("returns 400 for an oversized %s", async (field, length) => {
    mockGetVouchByToken.mockResolvedValue({
      id: "vouch-1",
      builderId: "builder-1",
      projectId: "project-1",
      completedAt: null,
    });

    const response = await POST(
      new Request("http://test.local", {
        method: "POST",
        body: JSON.stringify(validSubmission({ [field]: "x".repeat(length) })),
      }),
      params,
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid vouch submission",
      reason: "invalid_submission",
    });
    expect(mockRedeemVouch).not.toHaveBeenCalled();
  });

  it.each(["authorName", "relationship", "contribution"])(
    "rejects a whitespace-only required %s",
    async (field) => {
      mockGetVouchByToken.mockResolvedValue({
        id: "vouch-1",
        builderId: "builder-1",
        projectId: "project-1",
        completedAt: null,
      });

      const response = await POST(
        new Request("http://test.local", {
          method: "POST",
          body: JSON.stringify(validSubmission({ [field]: "   " })),
        }),
        params,
      );

      expect(response.status).toBe(400);
      expect(mockRedeemVouch).not.toHaveBeenCalled();
    },
  );

  it("maps service-level submission rejection to a client error", async () => {
    mockGetVouchByToken.mockResolvedValue({
      id: "vouch-1",
      builderId: "builder-1",
      projectId: "project-1",
      completedAt: null,
    });
    mockRedeemVouch.mockResolvedValue({
      ok: false,
      reason: "invalid_submission",
    });

    const response = await POST(
      new Request("http://test.local", {
        method: "POST",
        body: JSON.stringify(validSubmission()),
      }),
      params,
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid vouch submission",
      reason: "invalid_submission",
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

  it("returns a generic inactive response when atomic redemption rejects the target", async () => {
    mockGetVouchByToken.mockResolvedValue({
      id: "vouch-1",
      builderId: "builder-1",
      projectId: "project-1",
      completedAt: null,
    });
    mockRedeemVouch.mockResolvedValue({
      ok: false,
      reason: "invalid_token",
    });

    const res = await POST(
      new Request("http://test.local", {
        method: "POST",
        body: JSON.stringify({
          authorName: "Alex",
          relationship: "Mentor",
          contribution: "Shipped a useful project.",
        }),
      }),
      params,
    );
    const body = (await res.json()) as { reason?: string };

    expect(res.status).toBe(410);
    expect(body.reason).toBe("invalid_token");
    expect(mockGetBuilder).not.toHaveBeenCalled();
  });
});
