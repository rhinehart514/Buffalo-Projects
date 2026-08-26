// oxlint-disable anti-slop/no-module-mocking -- route tests isolate auth, storage, and notification boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  addView,
  builderGet,
  builderUpdate,
  viewsGet,
  verifyAuth,
  enforce,
  createViewNotification,
} = vi.hoisted(() => ({
  addView: vi.fn(),
  builderGet: vi.fn(),
  builderUpdate: vi.fn(),
  viewsGet: vi.fn(),
  verifyAuth: vi.fn(),
  enforce: vi.fn(),
  createViewNotification: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ verifyAuth }));
vi.mock("@/lib/rateLimit", () => ({
  enforce,
  ipIdentifier: vi.fn(() => "ip:test"),
}));
vi.mock("@/services/profileViewService", () => ({ createViewNotification }));
vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: vi.fn((name: string) => {
      if (name === "page_views") {
        return {
          add: addView,
          where: vi.fn(() => ({
            where: vi.fn(() => ({
              orderBy: vi.fn(() => ({ get: viewsGet })),
            })),
          })),
        };
      }
      return {
        where: vi.fn(() => ({
          limit: vi.fn(() => ({ get: builderGet })),
        })),
        doc: vi.fn(() => ({ get: builderGet })),
      };
    }),
  },
}));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: vi.fn(() => "SERVER_TIMESTAMP"),
    increment: vi.fn((value: number) => `INCREMENT_${value}`),
  },
}));
vi.mock("@/utils/logger", () => ({
  logger: { error: vi.fn(), warn: vi.fn() },
}));

import { GET, POST } from "../route";

type ViewPostBody = {
  handle?: string;
  referrer?: string;
  viewerId?: string;
  viewerName?: string;
  viewerRole?: string;
  campaignId?: string;
};

function postRequest(body: ViewPostBody): Request {
  return new Request("https://buffaloprojects.com/api/analytics/views", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function getRequest(handle = "jordan"): Request {
  return new Request(
    `https://buffaloprojects.com/api/analytics/views?handle=${handle}`,
  );
}

describe("/api/analytics/views", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    enforce.mockResolvedValue(null);
    verifyAuth.mockResolvedValue(null);
    addView.mockResolvedValue(undefined);
    builderUpdate.mockResolvedValue(undefined);
    createViewNotification.mockResolvedValue(undefined);
    builderGet.mockResolvedValue({
      empty: false,
      exists: true,
      data: () => ({ handle: "jordan" }),
      docs: [
        {
          id: "builder-1",
          ref: { update: builderUpdate },
        },
      ],
    });
    viewsGet.mockResolvedValue({
      docs: [
        { data: () => ({ date: "2026-08-25", referrerDomain: "example.com" }) },
        { data: () => ({ date: "2026-08-25", referrerDomain: null }) },
      ],
    });
  });

  it("records a normalized, privacy-safe anonymous view", async () => {
    const response = await POST(
      postRequest({
        handle: " Jordan ",
        referrer: "https://www.example.com/path",
        viewerId: "spoofed-user",
        viewerName: "Spoofed User",
        campaignId: "launch",
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(addView).toHaveBeenCalledWith(
      expect.objectContaining({
        handle: "jordan",
        referrerDomain: "example.com",
        viewerId: null,
        viewerName: null,
        campaignId: "launch",
      }),
    );
    expect(addView.mock.calls[0]?.[0]).not.toHaveProperty("viewerRole", "admin");
    expect(builderUpdate).toHaveBeenCalledWith({ profileViews: "INCREMENT_1" });
    expect(createViewNotification).toHaveBeenCalledWith(
      expect.objectContaining({ viewerId: null, viewerName: null }),
    );
  });

  it("uses only verified claims for an authenticated viewer and suppresses self-notifications", async () => {
    verifyAuth.mockResolvedValue({
      uid: "builder-1",
      name: "Verified User",
      role: "builder",
      picture: "https://example.com/verified.png",
    });

    const response = await POST(
      postRequest({
        handle: "jordan",
        viewerId: "attacker",
        viewerName: "Attacker",
        viewerRole: "admin",
      }),
    );

    expect(response.status).toBe(200);
    expect(addView).toHaveBeenCalledWith(
      expect.objectContaining({
        viewerId: "builder-1",
        viewerName: "Verified User",
        viewerRole: "builder",
        viewerAvatarUrl: "https://example.com/verified.png",
      }),
    );
    expect(createViewNotification).not.toHaveBeenCalled();
  });

  it("rejects invalid JSON and payloads before writing", async () => {
    const invalidJson = new Request(
      "https://buffaloprojects.com/api/analytics/views",
      { method: "POST", body: "not-json" },
    );
    expect((await POST(invalidJson)).status).toBe(400);
    expect((await POST(postRequest({ handle: "" }))).status).toBe(400);
    expect(addView).not.toHaveBeenCalled();
  });

  it("honors rate limits before touching analytics storage", async () => {
    enforce.mockResolvedValueOnce(
      Response.json({ error: "Too many requests" }, { status: 429 }),
    );

    const response = await POST(postRequest({ handle: "jordan" }));

    expect(response.status).toBe(429);
    expect(addView).not.toHaveBeenCalled();
  });

  it("returns private stats only to the owning builder", async () => {
    verifyAuth.mockResolvedValue({ uid: "builder-1" });

    const response = await GET(getRequest());
    // SAFETY: the route's successful JSON response is the asserted analytics stats contract.
    const body = (await response.json()) as {
      totalViews: number;
      viewsByDay: Record<string, number>;
      topReferrers: Record<string, number>;
    };

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(body).toEqual({
      totalViews: 2,
      viewsByDay: { "2026-08-25": 2 },
      topReferrers: { "example.com": 1 },
    });
    expect(body).not.toHaveProperty("viewerId");
  });

  it("does not disclose stats for an unowned handle or missing profile", async () => {
    verifyAuth.mockResolvedValue({ uid: "other-builder" });
    builderGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ handle: "other" }),
    });

    const response = await GET(getRequest("jordan"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      totalViews: 0,
      viewsByDay: {},
      topReferrers: {},
    });
    expect(viewsGet).not.toHaveBeenCalled();
  });

  it("requires authentication and handles storage failures without leaking details", async () => {
    const unauthorized = await GET(getRequest());
    expect(unauthorized.status).toBe(401);
    expect(unauthorized.headers.get("cache-control")).toBe("private, no-store");

    verifyAuth.mockResolvedValue({ uid: "builder-1" });
    builderGet.mockRejectedValueOnce(new Error("Firestore unavailable"));
    const response = await GET(getRequest());
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to fetch view stats" });
  });
});
