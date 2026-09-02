import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { verifyAuth } = vi.hoisted(() => ({
  verifyAuth: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ verifyAuth }));

import { GET } from "../route";

describe("GET /api/github/connect", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("OAUTH_STATE_SECRET", "oauth-state-secret");
    vi.stubEnv("GITHUB_CLIENT_ID", "github-client-id");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://buffaloprojects.com");
    verifyAuth.mockResolvedValue({ uid: "builder-1" });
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
});
