import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockDocSet, mockCollection } = vi.hoisted(() => {
  const mockDocSet = vi.fn();
  const mockCollection = vi.fn((name: string) => {
    if (name === "vouchTokens") {
      return {
        doc: vi.fn(() => ({ set: mockDocSet })),
        where: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        get: vi.fn().mockResolvedValue({ docs: [] }),
      };
    }
    return {};
  });
  return { mockDocSet, mockCollection };
});

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: vi.fn(() => "server-timestamp"),
  },
}));

vi.mock("@/lib/auth", () => ({
  verifyAuth: vi.fn(),
}));

vi.mock("@/lib/apiKeyAuth", () => ({
  verifyApiKey: vi.fn(),
}));

vi.mock("@/services/domainService", () => ({
  createVouch: vi.fn(),
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: mockCollection,
  },
}));

vi.mock("@/services/projectService", () => ({
  getProject: vi.fn(),
}));

vi.mock("@/utils/env", () => ({
  getSiteUrl: vi.fn(() => "https://buffaloprojects.com"),
}));

import { POST } from "../route";
import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import { createVouch } from "@/services/domainService";
import { getProject } from "@/services/projectService";

const mockUser = { uid: "builder-1", email: "builder@example.com" };

function makePostRequest(body: Record<string, unknown>) {
  return new Request("http://localhost/api/builder/me/vouch-tokens", {
    method: "POST",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/builder/me/vouch-tokens", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(verifyApiKey).mockResolvedValue(null);
    vi.mocked(getProject).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
    } as any);
    vi.mocked(createVouch).mockResolvedValue({
      id: "vouch-1",
      token: "vouch-token",
    } as any);
    mockDocSet.mockResolvedValue(undefined);
  });

  it("creates a project vouch token with the canonical site URL", async () => {
    const res = await POST(
      makePostRequest({ projectId: "project-1", note: "Review this" }),
    );
    const data = (await res.json()) as { url?: string; token?: string };

    expect(res.status).toBe(201);
    expect(data.token).toBe("vouch-token");
    expect(data.url).toBe("https://buffaloprojects.com/vouch/vouch-token");
    expect(createVouch).toHaveBeenCalledWith("builder-1", "project-1");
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
    vi.mocked(getProject).mockResolvedValue(null);

    const res = await POST(makePostRequest({ projectId: "missing-project" }));
    const data = (await res.json()) as { error?: string };

    expect(res.status).toBe(404);
    expect(data.error).toBe("Project not found");
    expect(createVouch).not.toHaveBeenCalled();
  });

  it("allows MCP API keys to create vouch tokens", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(mockUser);

    const res = await POST(
      makePostRequest({ projectId: "project-1", note: "MCP asks for review" }),
    );
    const data = (await res.json()) as { url?: string; token?: string };

    expect(res.status).toBe(201);
    expect(data.token).toBe("vouch-token");
    expect(data.url).toBe("https://buffaloprojects.com/vouch/vouch-token");
    expect(createVouch).toHaveBeenCalledWith("builder-1", "project-1");
  });
});
