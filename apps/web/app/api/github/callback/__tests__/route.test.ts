// oxlint-disable anti-slop/no-module-mocking -- OAuth callback tests isolate provider and persistence boundaries.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "crypto";
import { NextRequest } from "next/server";

const { fetchMock, getBuilder, patchBuilder } = vi.hoisted(() => ({
  fetchMock: vi.fn(),
  getBuilder: vi.fn(),
  patchBuilder: vi.fn(),
}));

vi.mock("@/services/domainService", () => ({ getBuilder, patchBuilder }));
vi.mock("@/utils/logger", () => ({ logger: { error: vi.fn() } }));

import { GET } from "../route";
import { OAUTH_STATE_COOKIE, signOAuthState } from "@/lib/http/oauthState";

function callbackRequest(
  state: string,
  nonce: string,
  code = "oauth-code",
): NextRequest {
  return new NextRequest(
    `https://buffaloprojects.com/api/github/callback?code=${code}&state=${encodeURIComponent(state)}`,
    {
      headers: { cookie: `${OAUTH_STATE_COOKIE.github}=${nonce}` },
    },
  );
}

function signedRequest(returnTo?: string): NextRequest {
  const signed = returnTo
    ? signOAuthState({ uid: "builder-1", returnTo })
    : signOAuthState({ uid: "builder-1" });
  return callbackRequest(signed.state, signed.nonce);
}

function manuallySignedRequest(returnTo: string): NextRequest {
  const nonce = "manually-signed-nonce";
  const payload = Buffer.from(
    JSON.stringify({
      uid: "builder-1",
      returnTo,
      nonce,
      ts: Date.now(),
    }),
  ).toString("base64url");
  const signature = createHmac("sha256", "oauth-state-secret")
    .update(payload)
    .digest("base64url");
  return callbackRequest(`${payload}.${signature}`, nonce);
}

describe("GET /api/github/callback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchMock.mockReset();
    vi.stubEnv("OAUTH_STATE_SECRET", "oauth-state-secret");
    vi.stubEnv("GITHUB_CLIENT_ID", "github-client-id");
    vi.stubEnv("GITHUB_CLIENT_SECRET", "github-client-secret");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://buffaloprojects.com");
    vi.stubGlobal("fetch", fetchMock);
    patchBuilder.mockResolvedValue(undefined);
    getBuilder.mockResolvedValue({
      socialLinks: { linkedin: "https://linkedin.com/in/builder" },
      tags: ["existing"],
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("rejects missing parameters and forged or cross-browser state before exchanging a token", async () => {
    const missing = await GET(
      new NextRequest("https://buffaloprojects.com/api/github/callback"),
    );
    expect(missing.headers.get("location")).toContain("reason=missing_params");

    const signed = signOAuthState({ uid: "builder-1" });
    const forged = await GET(
      callbackRequest(`${signed.state}tampered`, signed.nonce),
    );
    expect(forged.headers.get("location")).toContain("reason=invalid_state");

    const wrongBrowser = await GET(
      callbackRequest(signed.state, "different-nonce"),
    );
    expect(wrongBrowser.headers.get("location")).toContain(
      "reason=invalid_state",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    "/\\evil.example/account",
    "/%5Cevil.example/account",
    "/%2F%2Fevil.example/account",
    "/%0D%0Aset-cookie:evil",
  ])("rejects an unsafe signed return path: %s", async (returnTo) => {
    const response = await GET(manuallySignedRequest(returnTo));

    expect(response.headers.get("location")).toContain("reason=invalid_state");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("redirects safely when OAuth is not configured or token exchange fails", async () => {
    vi.stubEnv("GITHUB_CLIENT_ID", "");
    const notConfigured = await GET(signedRequest());
    expect(notConfigured.headers.get("location")).toContain(
      "reason=not_configured",
    );
    expect(fetchMock).not.toHaveBeenCalled();

    vi.stubEnv("GITHUB_CLIENT_ID", "github-client-id");
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ error: "bad_verification_code" }),
    });
    const failed = await GET(signedRequest());
    expect(failed.headers.get("location")).toContain("reason=token_failed");
    expect(patchBuilder).not.toHaveBeenCalled();

    fetchMock.mockReset();
    fetchMock.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ access_token: "must-not-be-accepted" }),
    });
    const rejectedToken = await GET(signedRequest());
    expect(rejectedToken.headers.get("location")).toContain(
      "reason=token_failed",
    );
    expect(patchBuilder).not.toHaveBeenCalled();
  });

  it("stores only GitHub profile data and public stats on success", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: "github-secret" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          login: "octocat",
          avatar_url: "https://avatars.example/octocat",
          bio: "Builder",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          {
            name: "active-repo",
            html_url: "https://github.com/octocat/active-repo",
            stargazers_count: 4,
            forks_count: 2,
            language: "TypeScript",
            description: "Public repo",
            updated_at: "2026-08-25T12:00:00.000Z",
            topics: ["web", "typescript"],
          },
          {
            name: "fork",
            html_url: "https://github.com/octocat/fork",
            fork: true,
          },
          {
            name: "archived",
            html_url: "https://github.com/octocat/archived",
            archived: true,
          },
        ],
      });

    const response = await GET(signedRequest("/app/settings?tab=github"));

    expect(response.headers.get("location")).toContain(
      "https://buffaloprojects.com/app/settings?tab=github&github=connected",
    );
    expect(response.headers.get("set-cookie")).toContain(
      `${OAUTH_STATE_COOKIE.github}=; Path=/; Max-Age=0`,
    );
    expect(patchBuilder).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({
        githubUsername: "octocat",
        githubRepoUrl: "https://github.com/octocat/active-repo",
        tags: ["existing", "typescript", "web"],
        githubStats: expect.objectContaining({
          repoCount: 1,
          totalStars: 4,
          totalForks: 2,
          topRepos: [expect.objectContaining({ name: "active-repo" })],
        }),
      }),
    );
    expect(patchBuilder.mock.calls[0]?.[1]).not.toHaveProperty(
      "githubAccessToken",
    );
    expect(JSON.stringify(patchBuilder.mock.calls[0]?.[1])).not.toContain(
      "github-secret",
    );
    expect(fetchMock.mock.calls[2]?.[0]).toBe(
      "https://api.github.com/users/octocat/repos?sort=pushed&per_page=10&type=owner",
    );
    expect(fetchMock.mock.calls[2]?.[1]).toEqual({
      headers: { Accept: "application/vnd.github+json" },
    });
  });

  it("does not write when the builder is missing or GitHub profile/repository fetch fails", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: "github-secret" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ login: "octocat" }),
      })
      .mockResolvedValueOnce({ ok: true, json: async () => [] });
    getBuilder.mockResolvedValueOnce(null);

    const missingBuilder = await GET(signedRequest());
    expect(missingBuilder.headers.get("location")).toContain(
      "reason=builder_not_found",
    );
    expect(patchBuilder).not.toHaveBeenCalled();

    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: "github-secret" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ login: "octocat" }),
      })
      .mockResolvedValueOnce({ ok: true, json: async () => [] });
    getBuilder.mockResolvedValueOnce({ status: "suspended", tags: [] });

    const suspended = await GET(signedRequest());
    expect(suspended.headers.get("location")).toContain(
      "reason=account_unavailable",
    );
    expect(patchBuilder).not.toHaveBeenCalled();

    fetchMock.mockReset();
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: "github-secret" }),
      })
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({ message: "rate limited" }),
      })
      .mockResolvedValueOnce({ ok: true, json: async () => [] });
    const failedProfile = await GET(signedRequest());
    expect(failedProfile.headers.get("location")).toContain(
      "reason=fetch_failed",
    );
    expect(patchBuilder).not.toHaveBeenCalled();
  });

  it("redirects upstream network errors without exposing provider details", async () => {
    fetchMock.mockRejectedValueOnce(new Error("GitHub network outage"));
    const response = await GET(signedRequest());
    expect(response.headers.get("location")).toContain("reason=token_error");
    expect(response.headers.get("location")).not.toContain("network outage");
    expect(patchBuilder).not.toHaveBeenCalled();
  });
});
