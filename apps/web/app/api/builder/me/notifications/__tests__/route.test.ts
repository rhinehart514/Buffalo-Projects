// oxlint-disable anti-slop/no-module-mocking -- isolate auth, rate limiting, and the owner preference document.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  adminDb,
  enforce,
  get,
  loggerError,
  loggerWarn,
  set,
  verifyAuth,
} = vi.hoisted(() => {
  const preferenceRef = {
    get: vi.fn(),
    set: vi.fn(),
  };
  const preferences = { doc: vi.fn(() => preferenceRef) };
  const builderRef = { collection: vi.fn(() => preferences) };
  const builders = { doc: vi.fn(() => builderRef) };
  const adminDb = { collection: vi.fn(() => builders) };
  return {
    adminDb,
    enforce: vi.fn(),
    get: preferenceRef.get,
    loggerError: vi.fn(),
    loggerWarn: vi.fn(),
    set: preferenceRef.set,
    verifyAuth: vi.fn(),
  };
});

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "SERVER_TIMESTAMP" },
}));
vi.mock("@/lib/auth", () => ({ verifyAuth }));
vi.mock("@/lib/rateLimit", () => ({ enforce }));
vi.mock("@/services/firebaseAdmin", () => ({ adminDb }));
vi.mock("@/utils/logger", () => ({ logger: { error: loggerError, warn: loggerWarn } }));

import { GET, PATCH } from "../route";

const decoded = { uid: "builder-1" };

function request(body?: string): Request {
  return new Request("http://localhost/api/builder/me/notifications", {
    method: body === undefined ? "GET" : "PATCH",
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body,
  });
}

describe("/api/builder/me/notifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyAuth.mockResolvedValue(decoded);
    enforce.mockResolvedValue(null);
    get.mockResolvedValue({ exists: false, data: () => undefined });
    set.mockResolvedValue(undefined);
  });

  it("requires authentication for GET and PATCH", async () => {
    verifyAuth.mockResolvedValue(null);

    const getResponse = await GET(request());
    const patchResponse = await PATCH(request(JSON.stringify({ email: {} })));

    expect(getResponse.status).toBe(401);
    expect(patchResponse.status).toBe(401);
    expect(enforce).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });

  it("returns the limiter response before reading or writing preferences", async () => {
    const limited = new Response("limited", { status: 429 });
    enforce.mockResolvedValue(limited);

    const response = await GET(request());

    expect(response).toBe(limited);
    expect(get).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });

  it("returns private defaults when no preference document exists", async () => {
    const response = await GET(request());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(body.preferences).toMatchObject({
      builderId: "builder-1",
      email: {
        transactional: true,
        coachDrafts: true,
        podActivity: false,
        vouchRequests: true,
        viewNotifications: true,
        weeklyDigest: true,
        alumniNetwork: false,
        marketing: false,
      },
    });
  });

  it("normalizes malformed stored preferences and preserves owner identity", async () => {
    get.mockResolvedValue({
      exists: true,
      data: () => ({
        builderId: "another-builder",
        email: { transactional: false, coachDrafts: "yes", marketing: true },
        unexpected: "do not expose",
      }),
    });

    const response = await GET(request());
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.preferences).toMatchObject({
      builderId: "builder-1",
      email: {
        transactional: true,
        coachDrafts: true,
        marketing: false,
      },
    });
    expect(body.preferences.unexpected).toBeUndefined();
  });

  it("returns a private generic error when preference storage fails", async () => {
    get.mockRejectedValue(new Error("Firestore unavailable"));

    const response = await GET(request());

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Failed to load notification preferences",
    });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it.each([
    "not-json",
    JSON.stringify([]),
    JSON.stringify({ email: { transactional: false } }),
    JSON.stringify({ email: { unknownPreference: true } }),
  ])("rejects invalid PATCH input: %s", async (body) => {
    const response = await PATCH(request(body));

    expect(response.status).toBe(400);
    expect(set).not.toHaveBeenCalled();
  });

  it("writes only validated preference fields under the authenticated owner", async () => {
    get.mockResolvedValue({
      exists: true,
      data: () => ({
        builderId: "builder-1",
        email: { transactional: true, coachDrafts: false },
        updatedAt: new Date("2026-08-25T12:00:00Z"),
      }),
    });

    const response = await PATCH(
      request(
        JSON.stringify({
          email: { coachDrafts: false, viewNotifications: false },
        }),
      ),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(set).toHaveBeenCalledWith(
      {
        builderId: "builder-1",
        updatedAt: "SERVER_TIMESTAMP",
        "email.coachDrafts": false,
        "email.viewNotifications": false,
      },
      { merge: true },
    );
  });

  it("returns a generic error when PATCH persistence fails", async () => {
    set.mockRejectedValue(new Error("Firestore unavailable"));

    const response = await PATCH(
      request(JSON.stringify({ email: { coachDrafts: false } })),
    );

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Failed to save notification preferences",
    });
  });
});
