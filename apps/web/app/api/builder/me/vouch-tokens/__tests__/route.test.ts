// oxlint-disable anti-slop/no-module-mocking -- isolate auth, project ownership, and token persistence boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockApiKey,
  mockCreateVouch,
  mockDocGet,
  mockDocSet,
  mockDocUpdate,
  mockGetProject,
  mockListGet,
  mockAuth,
  mockCollection,
} = vi.hoisted(() => {
  const mockDocSet = vi.fn();
  const mockDocGet = vi.fn();
  const mockDocUpdate = vi.fn();
  const mockListGet = vi.fn();
  const mockCollection = vi.fn((name: string) => {
    if (name === "vouchTokens") {
      return {
        doc: vi.fn(() => ({
          get: mockDocGet,
          set: mockDocSet,
          update: mockDocUpdate,
        })),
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
    mockCreateVouch: vi.fn(),
    mockDocGet,
    mockDocSet,
    mockDocUpdate,
    mockGetProject: vi.fn(),
    mockListGet,
  };
});

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: vi.fn(() => "server-timestamp"),
  },
}));

vi.mock("@/lib/auth", () => ({
  verifyAuth: mockAuth,
}));

vi.mock("@/lib/apiKeyAuth", () => ({
  verifyApiKey: mockApiKey,
}));

vi.mock("@/services/domainService", () => ({
  createVouch: mockCreateVouch,
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: mockCollection,
  },
}));

vi.mock("@/services/projectService", () => ({
  getProject: mockGetProject,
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
    mockAuth.mockResolvedValue(mockUser);
    mockApiKey.mockResolvedValue(null);
    mockGetProject.mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
    });
    mockCreateVouch.mockResolvedValue({
      id: "vouch-1",
      token: "vouch-token",
    });
    mockListGet.mockResolvedValue({ docs: [] });
    mockDocGet.mockResolvedValue({ exists: false, data: () => undefined });
    mockDocSet.mockResolvedValue(undefined);
    mockDocUpdate.mockResolvedValue(undefined);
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
    expect(mockCreateVouch).toHaveBeenCalledWith("builder-1", "project-1");
    expect(mockDocSet).toHaveBeenCalledWith(
      expect.objectContaining({
        token: "vouch-token",
        builderId: "builder-1",
        projectId: "project-1",
        vouchId: "vouch-1",
      }),
    );
  });

  it("rejects unknown project ids", async () => {
    mockGetProject.mockResolvedValue(null);

    const res = await POST(makeRequest({ projectId: "missing-project" }));
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({ error: "Project not found" });
    expect(mockCreateVouch).not.toHaveBeenCalled();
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
    expect(mockCreateVouch).toHaveBeenCalledWith("builder-1", "project-1");
  });

  it("requires either session or API-key ownership", async () => {
    mockAuth.mockResolvedValue(null);
    mockApiKey.mockResolvedValue(null);

    const response = await POST(makeRequest({}));

    expect(response.status).toBe(401);
    expect(mockCreateVouch).not.toHaveBeenCalled();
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
    expect(mockCreateVouch).not.toHaveBeenCalled();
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
          id: "token-malformed",
          data: () => ({ builderId: "builder-1", token: 42 }),
        },
        {
          id: "token-bad-fields",
          data: () => ({
            builderId: "builder-1",
            token: "safe-token",
            note: 42,
            createdAt: { toDate: () => { throw new Error("bad timestamp"); } },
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

  it("returns generic failures from vouch creation and persistence", async () => {
    mockCreateVouch.mockRejectedValueOnce(new Error("create failed"));
    const createResponse = await POST(makeRequest({}));
    expect(createResponse.status).toBe(500);

    mockCreateVouch.mockResolvedValueOnce({ id: "vouch-1", token: "token-1" });
    mockDocSet.mockRejectedValueOnce(new Error("write failed"));
    const writeResponse = await POST(makeRequest({}));
    expect(writeResponse.status).toBe(500);
    await expect(writeResponse.json()).resolves.toEqual({
      error: "Failed to save vouch token",
    });
  });
});
