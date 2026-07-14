import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  listActiveBuildersMock,
  getBuilderWithTokenMock,
  getBuilderProjectsMock,
  updateBuilderMock,
  fetchGitHubStatsMock,
  createCommitsMock,
  createReleasesMock,
  backfillRichnessMock,
} = vi.hoisted(() => ({
  listActiveBuildersMock: vi.fn(),
  getBuilderWithTokenMock: vi.fn(),
  getBuilderProjectsMock: vi.fn(),
  updateBuilderMock: vi.fn(),
  fetchGitHubStatsMock: vi.fn(),
  createCommitsMock: vi.fn(),
  createReleasesMock: vi.fn(),
  backfillRichnessMock: vi.fn(),
}));

vi.mock("@/lib/tokenEncryption", () => ({ decryptToken: () => "token" }));
vi.mock("@/services/domainService", () => ({
  listActiveBuilders: listActiveBuildersMock,
  getBuilderWithToken: getBuilderWithTokenMock,
  getBuilderProjects: getBuilderProjectsMock,
  updateBuilder: updateBuilderMock,
}));
vi.mock("@/services/githubStatsService", () => ({
  fetchGitHubStats: fetchGitHubStatsMock,
}));
vi.mock("@/services/workEntryService", () => ({
  createWorkEntriesFromCommits: createCommitsMock,
  createWorkEntriesFromReleases: createReleasesMock,
}));
vi.mock("@/services/githubRichnessService", () => ({
  backfillGitHubRichness: backfillRichnessMock,
}));
vi.mock("@/utils/logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { POST } from "./route";

const stats = {
  recentCommits: [
    { sha: "one", repo: "selected", message: "one", date: "2026-01-01" },
    { sha: "two", repo: "other", message: "two", date: "2026-01-02" },
  ],
  releases: [
    { tag: "v1", repo: "selected", name: "one", date: "2026-01-01" },
    { tag: "v2", repo: "other", name: "two", date: "2026-01-02" },
  ],
  syncedAt: "2026-01-02T00:00:00Z",
};

describe("GitHub sync cron controls", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listActiveBuildersMock.mockResolvedValue([
      { uid: "builder-1", githubUsername: "alice" },
    ]);
    getBuilderProjectsMock.mockResolvedValue([]);
    fetchGitHubStatsMock.mockResolvedValue(stats);
  });

  it("refreshes stats but creates no entries without explicit auto-log opt-in", async () => {
    getBuilderWithTokenMock.mockResolvedValue({
      uid: "builder-1",
      githubUsername: "alice",
      githubAccessToken: "sealed",
      githubAutoLog: false,
    });

    const response = await POST(
      new Request("http://localhost/api/cron/github-sync"),
    );

    expect(response.status).toBe(200);
    expect(updateBuilderMock).toHaveBeenCalled();
    expect(createCommitsMock).not.toHaveBeenCalled();
    expect(createReleasesMock).not.toHaveBeenCalled();
    expect(backfillRichnessMock).not.toHaveBeenCalled();
  });

  it("limits all backfill paths to selected repositories", async () => {
    getBuilderWithTokenMock.mockResolvedValue({
      uid: "builder-1",
      githubUsername: "alice",
      githubAccessToken: "sealed",
      githubAutoLog: true,
      githubSyncRepos: ["https://github.com/alice/selected"],
    });

    const response = await POST(
      new Request("http://localhost/api/cron/github-sync"),
    );

    expect(response.status).toBe(200);
    expect(createCommitsMock).toHaveBeenCalledWith(
      "builder-1",
      [expect.objectContaining({ repo: "selected" })],
      [],
    );
    expect(createReleasesMock).toHaveBeenCalledWith(
      "builder-1",
      [expect.objectContaining({ repo: "selected" })],
      [],
    );
    expect(backfillRichnessMock).toHaveBeenCalledWith(
      "builder-1",
      "token",
      "alice",
      [],
      { selectedRepos: new Set(["alice/selected", "selected"]) },
    );
  });
});
