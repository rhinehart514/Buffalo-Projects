// @vitest-environment jsdom
// oxlint-disable anti-slop/no-module-mocking -- isolate auth, project ownership, and token persistence boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockApiKey,
  mockIssueVouchToken,
  mockListOwnerVouchTokens,
  mockResolveEditableProject,
  mockListGet,
  mockAuth,
  mockCollection,
} = vi.hoisted(() => {
  const mockListGet = vi.fn();
  const mockCollection = vi.fn((name: string) => {
    if (name === "vouchTokens") {
      return {
        where: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        get: mockListGet,
      };
    }
    return {};
  });
  return {
    mockApiKey: vi.fn(),
    mockAuth: vi.fn(),
    mockCollection,
    mockIssueVouchToken: vi.fn(),
    mockListOwnerVouchTokens: vi.fn(),
    mockResolveEditableProject: vi.fn(),
    mockListGet,
  };
});

const { mockEnforce } = vi.hoisted(() => ({ mockEnforce: vi.fn() }));

vi.mock("@/lib/http/rateLimit", () => ({ enforce: mockEnforce }));

vi.mock("nanoid", () => ({ nanoid: vi.fn(() => "vouch-token") }));

vi.mock("@/builders/requestAuth", () => ({
  verifyBuilderSubject: mockAuth,
}));

vi.mock("@/lib/http/apiKeyAuth", () => ({
  verifyApiKey: mockApiKey,
}));

vi.mock("@/vouches/vouchService", () => ({
  issueVouchToken: mockIssueVouchToken,
  listOwnerVouchTokens: mockListOwnerVouchTokens,
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: mockCollection,
  },
}));

vi.mock("@/projects/repository", () => ({
  resolveEditableProject: mockResolveEditableProject,
}));

vi.mock("@/utils/env", () => ({
  getSiteUrl: vi.fn(() => "https://buffaloprojects.com"),
}));

import { GET, POST } from "../route";

const mockUser = { uid: "builder-1", email: "builder@example.com" };
interface VouchTokenBody {
  expiresInDays?: number;
  note?: string;
  projectId?: string;
}

function makeRequest(body: VouchTokenBody): Request {
  return new Request("http://localhost/api/builder/me/vouch-tokens", {
    method: "POST",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

function makeRawRequest(body: string): Request {
  return new Request("http://localhost/api/builder/me/vouch-tokens", {
    method: "POST",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body,
  });
}

describe("POST /api/builder/me/vouch-tokens", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockEnforce.mockResolvedValue(null);
    mockAuth.mockResolvedValue(mockUser);
    mockApiKey.mockResolvedValue(null);
    mockResolveEditableProject.mockResolvedValue({
      project: { id: "project-1", builderId: "builder-1" },
      storageOwnerId: "builder-1",
      isStorageOwner: true,
    });
    mockIssueVouchToken.mockResolvedValue({ vouchId: "vouch-1" });
    mockListGet.mockResolvedValue({ docs: [] });
    mockListOwnerVouchTokens.mockImplementation(async () => {
      const snapshot = await mockListGet();
      return snapshot.docs.flatMap(
        (document: { id: string; data: () => Record<string, unknown> }) => {
          const data = document.data();
          if (
            data["builderId"] !== mockUser.uid ||
            typeof data["token"] !== "string"
          ) {
            return [];
          }
          if (data["note"] !== undefined && typeof data["note"] !== "string") {
            return [];
          }
          const toIso = (value: unknown) => {
            if (!value || typeof value !== "object" || !("toDate" in value)) {
              return null;
            }
            try {
              const date = (value as { toDate: () => Date }).toDate();
              return date.toISOString();
            } catch {
              return null;
            }
          };
          const revokedAt = toIso(data["revokedAt"]);
          return [
            {
              id: document.id,
              token: data["token"],
              projectId:
                typeof data["projectId"] === "string"
                  ? data["projectId"]
                  : null,
              note: typeof data["note"] === "string" ? data["note"] : null,
              createdAt: toIso(data["createdAt"]),
              expiresAt: toIso(data["expiresAt"]),
              redeemed:
                !revokedAt &&
                (data["redeemed"] === true || Boolean(data["redeemedVouchId"])),
              redeemedAt: toIso(data["redeemedAt"]),
              revoked: Boolean(revokedAt),
              revokedAt,
            },
          ];
        },
      );
    });
  });

  it("spends the per-Builder daily issuance budget", async () => {
    mockEnforce.mockResolvedValueOnce(
      Response.json({ code: "RATE_LIMITED" }, { status: 429 }),
    );

    const res = await POST(makeRequest({}));

    expect(res.status).toBe(429);
    expect(mockEnforce).toHaveBeenCalledWith("api.vouch-issue", "builder-1");
    expect(mockIssueVouchToken).not.toHaveBeenCalled();
  });

  it("refuses a new link while 50 unredeemed links are outstanding", async () => {
    const future = new Date(Date.now() + 86_400_000).toISOString();
    const open = Array.from({ length: 50 }, (_, index) => ({
      id: `token-${index}`,
      token: `token-${index}`,
      projectId: null,
      note: null,
      createdAt: null,
      expiresAt: future,
      redeemed: false,
      redeemedAt: null,
      revoked: false,
      revokedAt: null,
    }));
    mockListOwnerVouchTokens.mockResolvedValueOnce(open);

    const res = await POST(makeRequest({}));

    expect(res.status).toBe(429);
    expect(mockIssueVouchToken).not.toHaveBeenCalled();

    // Used, revoked, and expired links do not count against the ceiling.
    mockListOwnerVouchTokens.mockResolvedValueOnce([
      ...open.slice(0, 47),
      { ...open[47]!, redeemed: true },
      { ...open[48]!, revoked: true },
      { ...open[49]!, expiresAt: new Date(0).toISOString() },
    ]);
    expect((await POST(makeRequest({}))).status).toBe(201);
  });

  it("creates a project vouch token with the canonical site URL", async () => {
    const res = await POST(
      makeRequest({ projectId: "project-1", note: "Review this" }),
    );
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual(
      expect.objectContaining({
        token: "vouch-token",
        url: "https://buffaloprojects.com/vouch/vouch-token",
      }),
    );
    expect(mockIssueVouchToken).toHaveBeenCalledWith(
      expect.objectContaining({
        builderId: "builder-1",
        project: { id: "project-1", storageOwnerId: "builder-1" },
        token: "vouch-token",
        note: "Review this",
      }),
    );
    expect(mockResolveEditableProject).toHaveBeenCalledWith(
      "project-1",
      "builder-1",
    );
  });

  it("rejects unknown project ids", async () => {
    mockResolveEditableProject.mockResolvedValue(null);

    const res = await POST(makeRequest({ projectId: "missing-project" }));
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({ error: "Project not found" });
    expect(mockIssueVouchToken).not.toHaveBeenCalled();
  });

  it("lets a co-owner request a vouch for the canonical shared Project", async () => {
    mockAuth.mockResolvedValue({ uid: "co-owner", email: "co@example.com" });
    mockResolveEditableProject.mockResolvedValue({
      project: { id: "canonical-project", builderId: "storage-owner" },
      storageOwnerId: "storage-owner",
      isStorageOwner: false,
    });

    const response = await POST(
      makeRequest({ projectId: "shared-project", note: "Review my work" }),
    );

    expect(response.status).toBe(201);
    expect(mockResolveEditableProject).toHaveBeenCalledWith(
      "shared-project",
      "co-owner",
    );
    expect(mockIssueVouchToken).toHaveBeenCalledWith(
      expect.objectContaining({
        builderId: "co-owner",
        project: {
          id: "canonical-project",
          storageOwnerId: "storage-owner",
        },
        note: "Review my work",
      }),
    );
    const body = (await response.json()) as Record<string, unknown>;
    expect(body).not.toHaveProperty("storageOwnerId");
  });

  it("does not grant project authority to a collaborator or stranger", async () => {
    mockResolveEditableProject.mockResolvedValue(null);

    const response = await POST(makeRequest({ projectId: "private-project" }));

    expect(response.status).toBe(404);
    expect(mockIssueVouchToken).not.toHaveBeenCalled();
  });

  it("allows MCP API keys to create vouch tokens", async () => {
    mockAuth.mockResolvedValue(null);
    mockApiKey.mockResolvedValue(mockUser);

    const res = await POST(
      makeRequest({ projectId: "project-1", note: "MCP asks for review" }),
    );
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual(
      expect.objectContaining({
        token: "vouch-token",
        url: "https://buffaloprojects.com/vouch/vouch-token",
      }),
    );
    expect(mockIssueVouchToken).toHaveBeenCalledWith(
      expect.objectContaining({
        builderId: "builder-1",
        project: { id: "project-1", storageOwnerId: "builder-1" },
      }),
    );
  });

  it("fails closed when Project authority changes before atomic issuance", async () => {
    mockIssueVouchToken.mockResolvedValueOnce(null);

    const response = await POST(makeRequest({ projectId: "project-1" }));

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: "Project not found",
    });
  });

  it("fails closed when Builder authority changes before projectless issuance", async () => {
    mockIssueVouchToken.mockResolvedValueOnce(null);

    const response = await POST(makeRequest({}));

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: "Vouch request unavailable",
    });
  });

  it("requires either session or API-key ownership", async () => {
    mockAuth.mockResolvedValue(null);
    mockApiKey.mockResolvedValue(null);

    const request = makeRequest({});
    const response = await POST(request);

    expect(response.status).toBe(401);
    expect(mockAuth).toHaveBeenCalledWith(request, {
      requireBuilder: true,
    });
    expect(mockIssueVouchToken).not.toHaveBeenCalled();
    expect(mockResolveEditableProject).not.toHaveBeenCalled();
  });

  it.each([
    "not-json",
    JSON.stringify({ expiresInDays: 0 }),
    JSON.stringify({ expiresInDays: 91 }),
    JSON.stringify({ unknown: true }),
    JSON.stringify({ note: "x".repeat(201) }),
  ])("rejects malformed or out-of-range token input: %s", async (body) => {
    const response = await POST(makeRawRequest(body));

    expect(response.status).toBe(400);
    expect(mockIssueVouchToken).not.toHaveBeenCalled();
  });

  it("lists only owner tokens, normalizes timestamps, and disables caching", async () => {
    const createdAt = new Date("2026-08-25T12:00:00Z");
    const expiresAt = new Date("2026-09-24T12:00:00Z");
    mockListGet.mockResolvedValue({
      docs: [
        {
          id: "token-1",
          data: () => ({
            builderId: "builder-1",
            token: "vouch-token",
            note: "Review this",
            createdAt: { toDate: () => createdAt },
            expiresAt: { toDate: () => expiresAt },
            redeemedVouchId: "vouch-1",
          }),
        },
        {
          id: "token-other",
          data: () => ({ builderId: "builder-2", token: "secret-token" }),
        },
        {
          id: "token-revoked",
          data: () => ({
            builderId: "builder-1",
            token: "revoked-token",
            createdAt: { toDate: () => createdAt },
            expiresAt: { toDate: () => expiresAt },
            revokedAt: { toDate: () => createdAt },
            // Legacy cancellations also set this flag. Revocation remains the
            // canonical terminal state in the owner projection.
            redeemed: true,
          }),
        },
        {
          id: "token-malformed",
          data: () => ({ builderId: "builder-1", token: 42 }),
        },
        {
          id: "token-bad-fields",
          data: () => ({
            builderId: "builder-1",
            token: "safe-token",
            note: 42,
            createdAt: {
              toDate: () => {
                throw new Error("bad timestamp");
              },
            },
          }),
        },
      ],
    });

    const response = await GET(
      new Request("http://localhost/api/builder/me/vouch-tokens"),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      tokens: [
        {
          id: "token-1",
          token: "vouch-token",
          projectId: null,
          note: "Review this",
          createdAt: createdAt.toISOString(),
          expiresAt: expiresAt.toISOString(),
          redeemed: true,
          redeemedAt: null,
          revoked: false,
          revokedAt: null,
        },
        {
          id: "token-revoked",
          token: "revoked-token",
          projectId: null,
          note: null,
          createdAt: createdAt.toISOString(),
          expiresAt: expiresAt.toISOString(),
          redeemed: false,
          redeemedAt: null,
          revoked: true,
          revokedAt: createdAt.toISOString(),
        },
      ],
    });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("returns a generic error when token storage fails", async () => {
    mockListGet.mockRejectedValue(new Error("Firestore unavailable"));

    const response = await GET(
      new Request("http://localhost/api/builder/me/vouch-tokens"),
    );

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Failed to load vouch tokens",
    });
  });

  it("returns one generic failure when the atomic issuance commit fails", async () => {
    mockIssueVouchToken.mockRejectedValueOnce(new Error("commit failed"));

    const response = await POST(makeRequest({}));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Failed to create vouch token",
    });
  });
});
