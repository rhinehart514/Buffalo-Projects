import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { verifyBuilderSubject } = vi.hoisted(() => ({
  verifyBuilderSubject: vi.fn(),
}));

vi.mock("@/lib/http/networkAuth", () => ({ verifyBuilderSubject }));

import { GET } from "../route";

describe("GET /api/github/connect", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("OAUTH_STATE_SECRET", "oauth-state-secret");
    vi.stubEnv("GITHUB_CLIENT_ID", "github-client-id");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://buffaloprojects.com");
    verifyBuilderSubject.mockResolvedValue({ uid: "builder-1" });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("requests only profile authority for a public-repository import", async () => {
    const response = await GET(
      new Request("https://buffaloprojects.com/api/github/connect", {
        headers: { accept: "application/json" },
      }),
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as { url: string };
    const authorizationUrl = new URL(body.url);
    expect(authorizationUrl.searchParams.get("scope")).toBe("read:user");
    expect(authorizationUrl.searchParams.get("scope")).not.toContain("repo");
  });

  it.each([
    "/\\evil.example/account",
    "/%5Cevil.example/account",
    "/%2F%2Fevil.example/account",
    "/%0D%0Aset-cookie:evil",
  ])("rejects an unsafe return path: %s", async (returnTo) => {
    const response = await GET(
      new Request(
        `https://buffaloprojects.com/api/github/connect?returnTo=${encodeURIComponent(returnTo)}`,
        { headers: { accept: "application/json" } },
      ),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid return path",
    });
  });
});
