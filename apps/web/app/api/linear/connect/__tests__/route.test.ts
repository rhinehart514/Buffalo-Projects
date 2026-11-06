import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/builders/requestAuth", () => ({
  verifyBuilderSubject: vi.fn(),
}));

vi.mock("@/services/linearService", () => ({
  clearLinearCredentials: vi.fn(),
  deleteLinearWebhook: vi.fn(),
  getLinearCredentials: vi.fn(),
  openLinearAccessToken: vi.fn(),
}));

import { GET } from "../route";

import { verifyBuilderSubject } from "@/builders/requestAuth";
import { OAUTH_STATE_COOKIE, verifyOAuthState } from "@/lib/http/oauthState";

describe("GET /api/linear/connect", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("LINEAR_CLIENT_ID", "linear-client-id");
    vi.stubEnv("OAUTH_STATE_SECRET", "oauth-state-secret");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://buffaloprojects.com");
    vi.mocked(verifyBuilderSubject).mockResolvedValue({
      uid: "builder-1",
    } as never);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns a signed state and nonce cookie for the OAuth round-trip", async () => {
    const response = await GET(
      new Request(
        "https://buffaloprojects.com/api/linear/connect?returnTo=%2Fapp%2Fsettings",
        {
          headers: {
            Accept: "application/json",
            Authorization: "Bearer test-token",
          },
        },
      ),
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as { url: string };
    const authorizeUrl = new URL(body.url);
    const state = authorizeUrl.searchParams.get("state");
    const cookie = response.headers.get("set-cookie") ?? "";
    const nonce = new RegExp(`${OAUTH_STATE_COOKIE.linear}=([^;]+)`).exec(
      cookie,
    )?.[1];

    expect(state).toBeTruthy();
    expect(nonce).toBeTruthy();
    expect(verifyOAuthState(state, nonce)).toEqual({
      uid: "builder-1",
      returnTo: "/app/settings",
    });
    expect(cookie).toContain("HttpOnly");
  });

  it.each([
    "/\\evil.example/account",
    "/%5Cevil.example/account",
    "/%2F%2Fevil.example/account",
    "/%0D%0Aset-cookie:evil",
  ])("rejects an unsafe return path: %s", async (returnTo) => {
    const response = await GET(
      new Request(
        `https://buffaloprojects.com/api/linear/connect?returnTo=${encodeURIComponent(returnTo)}`,
        {
          headers: {
            Accept: "application/json",
            Authorization: "Bearer test-token",
          },
        },
      ),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid return path",
    });
  });
});
