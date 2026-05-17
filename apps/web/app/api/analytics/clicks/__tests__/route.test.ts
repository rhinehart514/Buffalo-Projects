import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockBuilderDocGet,
  mockBuilderQueryGet,
  mockBuilderRefUpdate,
  mockCollection,
  mockProofClicksAdd,
  mockProofClicksGet,
} = vi.hoisted(() => {
  const mockProofClicksAdd = vi.fn().mockResolvedValue({ id: "click-1" });
  const mockProofClicksGet = vi.fn();
  const proofClicksQuery = {
    get: mockProofClicksGet,
  };
  const proofClicksCollection = {
    add: mockProofClicksAdd,
    where: vi.fn().mockReturnValue(proofClicksQuery),
  };

  const mockBuilderRefUpdate = vi.fn().mockResolvedValue(undefined);
  const mockBuilderQueryGet = vi.fn();
  const builderQuery = {
    where: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    get: mockBuilderQueryGet,
  };
  const mockBuilderDocGet = vi.fn();
  const buildersCollection = {
    where: vi.fn().mockReturnValue(builderQuery),
    doc: vi.fn().mockReturnValue({
      get: mockBuilderDocGet,
    }),
  };

  const mockCollection = vi.fn((name: string) => {
    if (name === "proof_clicks") {
      return proofClicksCollection;
    }
    if (name === "builders") {
      return buildersCollection;
    }
    return {};
  });

  return {
    mockBuilderDocGet,
    mockBuilderQueryGet,
    mockBuilderRefUpdate,
    mockCollection,
    mockProofClicksAdd,
    mockProofClicksGet,
  };
});

vi.mock("@/lib/auth", () => ({
  verifyAuth: vi.fn(),
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: { collection: mockCollection },
}));

vi.mock("@/services/launchControlService", () => ({
  recordResponseEvent: vi.fn(),
}));

vi.mock("@/utils/logger", () => ({
  logger: {
    error: vi.fn(),
    warn: vi.fn(),
  },
}));

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    increment: vi.fn((value: number) => ({ _type: "increment", value })),
    serverTimestamp: vi.fn(() => ({ _type: "serverTimestamp" })),
  },
}));

import { GET, POST } from "../route";
import { verifyAuth } from "@/lib/auth";
import { recordResponseEvent } from "@/services/launchControlService";

function makePostRequest(body: Record<string, unknown>) {
  return new Request("http://localhost/api/analytics/clicks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function makeGetRequest(handle: string) {
  return new Request(
    `http://localhost/api/analytics/clicks?handle=${encodeURIComponent(handle)}`,
    {
      method: "GET",
      headers: { Authorization: "Bearer mock-token" },
    },
  );
}

function clickDoc(type: string) {
  return { data: () => ({ type }) };
}

describe("POST /api/analytics/clicks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBuilderQueryGet.mockResolvedValue({
      empty: false,
      docs: [
        {
          id: "builder-1",
          ref: { update: mockBuilderRefUpdate },
          data: () => ({ handle: "jordan" }),
        },
      ],
    });
  });

  it("records supporting artifact clicks as project signals", async () => {
    const res = await POST(
      makePostRequest({
        type: "supporting",
        handle: " Jordan ",
        projectId: "project-1",
        launchId: "launch-1",
        campaignId: "campaign-1",
        channel: "direct",
        projectTitle: "Signal Board",
        targetUrl: "https://docs.example.com/signal-board-notes",
      }),
    );
    const data = (await res.json()) as { ok?: boolean };

    expect(res.status).toBe(200);
    expect(data.ok).toBe(true);
    expect(mockProofClicksAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "supporting",
        handle: "jordan",
        projectId: "project-1",
        launchId: "launch-1",
        campaignId: "campaign-1",
        channel: "direct",
        projectTitle: "Signal Board",
        targetUrl: "https://docs.example.com/signal-board-notes",
        clickedAt: { _type: "serverTimestamp" },
      }),
    );
    expect(mockBuilderRefUpdate).toHaveBeenCalledWith({
      supportingClicks: { _type: "increment", value: 1 },
    });
    expect(recordResponseEvent).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({
        projectId: "project-1",
        launchId: "launch-1",
        campaignId: "campaign-1",
        type: "supporting_artifact_click",
        channel: "direct",
        targetUrl: "https://docs.example.com/signal-board-notes",
        metadata: expect.objectContaining({
          handle: "jordan",
          projectTitle: "Signal Board",
          clickType: "supporting",
        }),
      }),
    );
  });
});

describe("GET /api/analytics/clicks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyAuth).mockResolvedValue({
      uid: "builder-1",
      email: "jordan@example.com",
    } as any);
    mockBuilderDocGet.mockResolvedValue({
      exists: true,
      data: () => ({ handle: "jordan" }),
    });
  });

  it("includes supporting artifact clicks in owned click stats", async () => {
    mockProofClicksGet.mockResolvedValue({
      docs: [
        clickDoc("supporting"),
        clickDoc("supporting"),
        clickDoc("demo"),
        clickDoc("github"),
        clickDoc("share"),
      ],
    });

    const res = await GET(makeGetRequest("JORDAN"));
    const data = (await res.json()) as {
      demoClicks?: number;
      githubClicks?: number;
      supportingClicks?: number;
      shareClicks?: number;
      total?: number;
    };

    expect(res.status).toBe(200);
    expect(data).toEqual(
      expect.objectContaining({
        demoClicks: 1,
        githubClicks: 1,
        supportingClicks: 2,
        shareClicks: 1,
        total: 5,
      }),
    );
  });
});
