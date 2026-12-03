import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";
import { signOAuthState } from "@/lib/http/oauthState";
import { readGitHubImportToken } from "@/projectImport/store";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

let fixture: ReturnType<typeof installAdminNetworkFixture>;
beforeEach(() => {
  fixture = installAdminNetworkFixture("owner", "owner@example.org");
  vi.stubEnv("OAUTH_STATE_SECRET", "test-state-secret");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://bp.test");
  vi.stubEnv("GITHUB_CLIENT_ID", "test-client");
  vi.stubEnv("GITHUB_CLIENT_SECRET", "test-secret");
  vi.stubEnv("PROJECT_IMPORT_ALLOWLIST_ONLY", "0");
});
afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
function request(valid = true) {
  const { state, nonce } = signOAuthState({ uid: "owner" });
  return new NextRequest(
    `https://bp.test/api/github/callback/import?code=code&state=${encodeURIComponent(state)}`,
    { headers: { Cookie: `github_oauth_state=${valid ? nonce : "wrong"}` } },
  );
}
async function landing(input: NextRequest, status: string) {
  const response = await GET(input);
  expect(response.status).toBe(307);
  expect(response.headers.get("Location")).toBe(
    `https://bp.test/app/sources?github=${status}`,
  );
  expect(response.headers.get("Set-Cookie")).toContain("github_oauth_state=;");
}

describe("GitHub import callback", () => {
  it("rejects a nonce mismatch and a disabled account's import access", async () => {
    await landing(request(false), "error");
    vi.stubEnv("PROJECT_IMPORT_ALLOWLIST_ONLY", "1");
    vi.stubEnv("PROJECT_MODEL_BUILDER_IDS", "");
    await landing(request(), "not_enabled");
    expect(fixture.updated).toHaveLength(0);
  });
  it("requires configured credentials", async () => {
    vi.stubEnv("GITHUB_CLIENT_SECRET", "");
    await landing(request(), "not_configured");
  });
  it("encrypts the token for the state owner after a successful exchange", async () => {
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      expect(url).toBe("https://github.com/login/oauth/access_token");
      expect(JSON.parse(String(init?.body))).toEqual({
        client_id: "test-client",
        client_secret: "test-secret",
        code: "code",
      });
      return Response.json({
        access_token: "test-github-bearer",
        scope: "repo",
      });
    });
    await landing(request(), "connected");
    expect(await readGitHubImportToken("owner")).toBe("test-github-bearer");
    expect(
      fixture.values.get("builders/owner")?.githubImportToken,
    ).not.toContain("test-github-bearer");
    expect(fixture.values.has("builders/stranger")).toBe(false);
  });
  it("returns safely from provider rejection and transport failure", async () => {
    vi.stubGlobal("fetch", async () =>
      Response.json({ error: "bad_code" }, { status: 401 }),
    );
    await landing(request(), "error");
    vi.stubGlobal("fetch", async () => {
      throw new Error("offline");
    });
    await landing(request(), "error");
    expect(await readGitHubImportToken("owner")).toBeNull();
  });
});
