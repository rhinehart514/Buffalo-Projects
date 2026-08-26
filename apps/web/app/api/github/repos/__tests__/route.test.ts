// oxlint-disable anti-slop/no-module-mocking -- route tests isolate GitHub, auth, and persistence boundaries.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  fetchMock,
  verifyAuth,
  decryptToken,
  getBuilderWithToken,
  getProjects,
} = vi.hoisted(() => ({
  fetchMock: vi.fn(),
  verifyAuth: vi.fn(),
  decryptToken: vi.fn(),
  getBuilderWithToken: vi.fn(),
  getProjects: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ verifyAuth }));
vi.mock("@/lib/tokenEncryption", () => ({ decryptToken }));
vi.mock("@/services/domainService", () => ({ getBuilderWithToken }));
vi.mock("@/services/projectService", () => ({ getProjects }));
vi.mock("@/utils/logger", () => ({ logger: { warn: vi.fn(), error: vi.fn() } }));

import { GET } from "../route";

const repo = {
  id: 101,
  name: "example",
  full_name: "octocat/example",
  description: "Public description",
  html_url: "https://github.com/octocat/example",
  default_branch: "main",
  language: "TypeScript",
  private: false,
  pushed_at: "2026-08-25T12:00:00.000Z",
  topics: ["web"],
};

function request(): Request {
  return new Request("https://buffaloprojects.com/api/github/repos");
}

describe("GET /api/github/repos", () => {
  let uid = 0;

  beforeEach(() => {
    vi.clearAllMocks();
    uid += 1;
    verifyAuth.mockResolvedValue({ uid: `builder-${uid}` });
    getBuilderWithToken.mockResolvedValue({ githubAccessToken: "sealed-token" });
    decryptToken.mockReturnValue("github-secret");
    getProjects.mockResolvedValue([
      { githubRepoUrl: "https://github.com/octocat/example/" },
    ]);
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => [repo],
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("NODE_ENV", "production");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("requires Firebase authentication and never exposes the stored token", async () => {
    verifyAuth.mockResolvedValueOnce(null);
    const response = await GET(request());
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ error: "Unauthorized" });
    expect(getBuilderWithToken).not.toHaveBeenCalled();
  });

  it("returns privacy-safe repo summaries and marks imported repos", async () => {
    const response = await GET(request());
    // SAFETY: this test exercises the route's documented successful response shape.
    const body = (await response.json()) as {
      ok: boolean;
      repos: Array<{ name: string; alreadyImported: boolean }>;
    };

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(body).toEqual({
      ok: true,
      repos: [expect.objectContaining({ name: "example", alreadyImported: true })],
    });
    expect(JSON.stringify(body)).not.toContain("github-secret");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.github.com/user/repos?per_page=100&sort=pushed&affiliation=owner,collaborator",
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer github-secret" }),
      }),
    );
  });

  it("serves the per-user cache without calling GitHub again", async () => {
    await GET(request());
    const second = await GET(request());
    expect(second.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getProjects).toHaveBeenCalledTimes(1);
  });

  it("reports disconnected builders without making an upstream request", async () => {
    getBuilderWithToken.mockResolvedValueOnce({ githubAccessToken: null });
    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: false,
      error: "github_disconnected",
      code: "RECONNECT_GITHUB",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns a not-found response when the authenticated builder record is absent", async () => {
    getBuilderWithToken.mockResolvedValueOnce(null);

    const response = await GET(request());
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Builder not found" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses the development fallback only when the stored token cannot be decrypted", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("GITHUB_TOKEN", "dev-pat");
    decryptToken.mockImplementationOnce(() => {
      throw new Error("bad ciphertext");
    });

    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: "Bearer dev-pat" }) }),
    );
  });

  it("maps GitHub auth and rate-limit responses to safe reconnect statuses", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 401, headers: new Headers(), json: vi.fn() });
    const disconnected = await GET(request());
    expect(disconnected.status).toBe(200);
    expect(await disconnected.json()).toEqual({
      ok: false,
      error: "github_disconnected",
      code: "RECONNECT_GITHUB",
    });

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 403,
      headers: new Headers({ "x-ratelimit-reset": `${Math.floor(Date.now() / 1000) + 30}` }),
      json: vi.fn(),
    });
    const rateLimited = await GET(request());
    expect(rateLimited.status).toBe(200);
    expect(await rateLimited.json()).toEqual({ ok: false, error: "rate_limited", retryAfter: expect.any(Number) });
  });

  it("returns a safe gateway error for upstream and local failures", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: "Internal details",
      headers: new Headers(),
      json: vi.fn(),
    });
    const upstream = await GET(request());
    expect(upstream.status).toBe(502);
    expect(await upstream.json()).toEqual({ ok: false, error: "github_error", status: 500 });

    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => ({ malformed: true }),
    });
    const malformed = await GET(request());
    expect(malformed.status).toBe(502);
    expect(await malformed.json()).toEqual({ ok: false, error: "github_error" });

    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => [repo],
    });
    getProjects.mockRejectedValueOnce(new Error("database secret"));
    const database = await GET(request());
    expect(database.status).toBe(500);
    expect(await database.json()).toEqual({ ok: false, error: "github_error" });

    fetchMock.mockRejectedValueOnce(new Error("network secret"));
    const network = await GET(request());
    expect(network.status).toBe(502);
    expect(await network.json()).toEqual({ ok: false, error: "github_error" });
  });
});
