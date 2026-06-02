import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  verifyAuth: vi.fn(),
}));

vi.mock("@/lib/tokenEncryption", () => ({
  decryptToken: vi.fn(),
}));

vi.mock("@/services/domainService", () => ({
  getBuilderWithToken: vi.fn(),
  getBuilderProjects: vi.fn(),
  updateBuilder: vi.fn(),
}));

vi.mock("@/services/githubStatsService", () => ({
  fetchGitHubStats: vi.fn(),
}));

vi.mock("@/services/workEntryService", () => ({
  createWorkEntriesFromCommits: vi.fn(),
  createWorkEntriesFromReleases: vi.fn(),
}));

vi.mock("@/utils/logger", () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import { POST } from "../route";
import { verifyAuth } from "@/lib/auth";
import { decryptToken } from "@/lib/tokenEncryption";
import {
  getBuilderProjects,
  getBuilderWithToken,
  updateBuilder,
} from "@/services/domainService";
import { fetchGitHubStats } from "@/services/githubStatsService";
import { createWorkEntriesFromCommits } from "@/services/workEntryService";

function makeRequest() {
  return new Request("http://localhost/api/github/sync", {
    method: "POST",
    headers: { Authorization: "Bearer mock-token" },
  });
}

describe("POST /api/github/sync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NODE_ENV", "development");
    vi.mocked(verifyAuth).mockResolvedValue({ uid: "builder-1" } as never);
    vi.mocked(getBuilderWithToken).mockResolvedValue({
      githubAccessToken: "sealed-ciphertext",
      githubUsername: "rhinehart514",
    } as never);
    vi.mocked(getBuilderProjects).mockResolvedValue([
      {
        id: "p1",
        githubRepoUrl: "https://github.com/rhinehart514/founder-os",
      },
    ] as never);
    vi.mocked(updateBuilder).mockResolvedValue(undefined as never);
    vi.mocked(fetchGitHubStats).mockResolvedValue({
      recentCommits: [
        { sha: "abc1234", repo: "rhinehart514/founder-os", message: "ship it" },
      ],
      releases: [],
      syncedAt: "2026-06-02T00:00:00Z",
    } as never);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("falls back to GITHUB_TOKEN in dev when the stored token can't be decrypted, and logs commits", async () => {
    vi.mocked(decryptToken).mockImplementation(() => {
      throw new Error("Unsupported state or unable to authenticate data");
    });
    vi.stubEnv("GITHUB_TOKEN", "ghp_devtoken");

    const res = await POST(makeRequest());
    const data = (await res.json()) as { ok?: boolean };

    expect(res.status).toBe(200);
    expect(data.ok).toBe(true);
    // Uses the dev PAT, not the undecryptable stored token.
    expect(fetchGitHubStats).toHaveBeenCalledWith(
      "ghp_devtoken",
      "rhinehart514",
    );
    // The pipeline runs: commits become work entries for the builder's projects.
    expect(createWorkEntriesFromCommits).toHaveBeenCalledWith(
      "builder-1",
      expect.arrayContaining([expect.objectContaining({ sha: "abc1234" })]),
      expect.any(Array),
    );
  });

  it("prompts reconnect (400) when the token can't be decrypted and no dev fallback exists", async () => {
    vi.mocked(decryptToken).mockImplementation(() => {
      throw new Error("bad");
    });
    vi.stubEnv("GITHUB_TOKEN", "");

    const res = await POST(makeRequest());
    const data = (await res.json()) as {
      error?: string;
      reconnectUrl?: string;
    };

    expect(res.status).toBe(400);
    expect(data.error).toBe("token_invalid");
    expect(data.reconnectUrl).toBe("/api/github/connect");
    expect(fetchGitHubStats).not.toHaveBeenCalled();
  });

  it("uses the stored OAuth token when it decrypts cleanly", async () => {
    vi.mocked(decryptToken).mockReturnValue("gho_realoauth");
    vi.stubEnv("GITHUB_TOKEN", "");

    const res = await POST(makeRequest());

    expect(res.status).toBe(200);
    expect(fetchGitHubStats).toHaveBeenCalledWith(
      "gho_realoauth",
      "rhinehart514",
    );
  });
});
