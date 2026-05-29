import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  getBuilderProjectsMock,
  updateBuilderMock,
  createRawWorkEventIdempotentMock,
  createWorkEntryIdempotentMock,
  enqueueMock,
  createMilestoneIdempotentMock,
  builderQuerySnap,
} = vi.hoisted(() => {
  const snap = {
    empty: false,
    docs: [{ id: "builder-1" }] as Array<{ id: string }>,
  };
  return {
    getBuilderProjectsMock: vi.fn(async () => []),
    updateBuilderMock: vi.fn(async () => {}),
    createRawWorkEventIdempotentMock: vi.fn(async (_b: string, data: any) => ({
      id: `rwe_${data.sourceRef}`,
      created: true,
    })),
    createWorkEntryIdempotentMock: vi.fn(async (_b: string, ref: string) => ({
      id: `we_${ref}`,
      created: true,
    })),
    enqueueMock: vi.fn(async () => "job-id"),
    createMilestoneIdempotentMock: vi.fn(async (_b: string, id: string) => ({
      id,
      created: true,
    })),
    builderQuerySnap: snap,
  };
});

vi.mock("@/services/domainService", () => ({
  getBuilderProjects: getBuilderProjectsMock,
  updateBuilder: updateBuilderMock,
}));

vi.mock("@/services/workEntryService", () => ({
  createWorkEntryIdempotent: createWorkEntryIdempotentMock,
}));

vi.mock("@/services/rawWorkEventService", () => ({
  createRawWorkEventIdempotent: createRawWorkEventIdempotentMock,
}));

vi.mock("@/services/queue", () => ({
  enqueue: enqueueMock,
}));

vi.mock("@/services/milestoneService", () => ({
  createMilestoneIdempotent: createMilestoneIdempotentMock,
}));

vi.mock("@/utils/logger", () => ({
  logger: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  },
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: () => ({
      where: () => ({
        limit: () => ({
          get: async () => builderQuerySnap,
        }),
      }),
    }),
  },
}));

// Imported last so mocks are in place.
import { normalizeGitHub } from "../github";

beforeEach(() => {
  getBuilderProjectsMock.mockClear();
  getBuilderProjectsMock.mockResolvedValue([]);
  updateBuilderMock.mockClear();
  createRawWorkEventIdempotentMock.mockClear();
  createWorkEntryIdempotentMock.mockClear();
  createWorkEntryIdempotentMock.mockImplementation(
    async (_b: string, ref: string) => ({ id: `we_${ref}`, created: true }),
  );
  enqueueMock.mockClear();
  createMilestoneIdempotentMock.mockClear();
  createMilestoneIdempotentMock.mockImplementation(
    async (_b: string, id: string) => ({ id, created: true }),
  );
  builderQuerySnap.empty = false;
  builderQuerySnap.docs = [{ id: "builder-1" }];
});

describe("normalizeGitHub — push", () => {
  it("creates a WorkEntry per commit and skips coach for untagged commits", async () => {
    const result = await normalizeGitHub({
      event: "push",
      deliveryId: "d1",
      body: {
        sender: { login: "alice" },
        repository: { html_url: "https://github.com/a/r", name: "r" },
        commits: [
          {
            id: "sha1",
            message: "wip tidy",
            timestamp: "2026-04-01T00:00:00Z",
          },
          {
            id: "sha2",
            message: "more wip",
            timestamp: "2026-04-01T00:05:00Z",
          },
        ],
      },
    });

    expect(result.status).toBe("ok");
    expect(result.workEntryIds).toEqual(["we_sha1", "we_sha2"]);
    expect(createWorkEntryIdempotentMock).toHaveBeenCalledTimes(2);
    expect(enqueueMock).not.toHaveBeenCalled();
  });

  it("enqueues agent.coach.draft when commit message carries a [ship] tag", async () => {
    await normalizeGitHub({
      event: "push",
      deliveryId: "d2",
      body: {
        sender: { login: "alice" },
        repository: { html_url: "https://github.com/a/r", name: "r" },
        commits: [
          {
            id: "sha9",
            message: "[ship] launch landing page",
            timestamp: "2026-04-01T00:00:00Z",
          },
        ],
      },
    });

    expect(enqueueMock).toHaveBeenCalledTimes(1);
    const [topic, payload] = enqueueMock.mock.calls[0]!;
    expect(topic).toBe("agent.coach.draft");
    expect(payload).toMatchObject({
      builderId: "builder-1",
      source: "github_commit",
      reason: "tagged-commit",
    });
  });

  it("skips when sender unknown", async () => {
    builderQuerySnap.empty = true;
    builderQuerySnap.docs = [];

    const result = await normalizeGitHub({
      event: "push",
      deliveryId: "d3",
      body: {
        sender: { login: "stranger" },
        commits: [{ id: "sha", message: "hi" }],
      },
    });

    expect(result.status).toBe("skipped");
    expect(result.skipReason).toBe("builder-not-found");
    expect(createWorkEntryIdempotentMock).not.toHaveBeenCalled();
  });

  it("skips duplicates silently (created:false from idempotent write)", async () => {
    createWorkEntryIdempotentMock.mockResolvedValueOnce({
      id: "we_sha1",
      created: false,
    });

    const result = await normalizeGitHub({
      event: "push",
      deliveryId: "d4",
      body: {
        sender: { login: "alice" },
        commits: [
          {
            id: "sha1",
            message: "[ship] retry",
            timestamp: "2026-04-01T00:00:00Z",
          },
        ],
      },
    });

    expect(result.workEntryIds).toEqual([]);
    expect(enqueueMock).not.toHaveBeenCalled();
  });

  it("publishes a milestone when a tagged commit matches a project repo", async () => {
    getBuilderProjectsMock.mockResolvedValueOnce([
      {
        id: "proj-1",
        githubRepoUrl: "https://github.com/a/r",
      },
    ] as never);

    const result = await normalizeGitHub({
      event: "push",
      deliveryId: "d-ms",
      body: {
        sender: { login: "alice" },
        repository: { html_url: "https://github.com/a/r", name: "r" },
        commits: [
          {
            id: "sha-ms",
            message: "[ship] auth flow live for 50 users",
            timestamp: "2026-05-20T12:00:00Z",
          },
        ],
      },
    });

    expect(result.status).toBe("ok");
    expect(createMilestoneIdempotentMock).toHaveBeenCalledTimes(1);
    expect(result.milestoneIds).toHaveLength(1);

    const [builderArg, idArg, payload] =
      createMilestoneIdempotentMock.mock.calls[0]!;
    expect(builderArg).toBe("builder-1");
    expect(typeof idArg).toBe("string");
    expect(idArg).toMatch(/^ms_[a-f0-9]{32}$/);
    expect(payload).toEqual({
      shipped: "auth flow live for 50 users",
      learned: "",
      next: "",
      projectId: "proj-1",
      source: "github",
      sourceRef: "sha-ms",
    });
  });

  it("does not publish a milestone for untagged commits", async () => {
    getBuilderProjectsMock.mockResolvedValueOnce([
      {
        id: "proj-1",
        githubRepoUrl: "https://github.com/a/r",
      },
    ] as never);

    await normalizeGitHub({
      event: "push",
      deliveryId: "d-ms-skip",
      body: {
        sender: { login: "alice" },
        repository: { html_url: "https://github.com/a/r", name: "r" },
        commits: [
          {
            id: "sha-plain",
            message: "wip refactor",
            timestamp: "2026-05-20T12:00:00Z",
          },
        ],
      },
    });

    expect(createMilestoneIdempotentMock).not.toHaveBeenCalled();
  });

  it("does not publish a milestone when commit repo does not match any project", async () => {
    // No project list — repo URL won't match.
    getBuilderProjectsMock.mockResolvedValueOnce([] as never);

    await normalizeGitHub({
      event: "push",
      deliveryId: "d-ms-no-match",
      body: {
        sender: { login: "alice" },
        repository: { html_url: "https://github.com/a/r", name: "r" },
        commits: [
          {
            id: "sha-no-match",
            message: "[ship] launched",
            timestamp: "2026-05-20T12:00:00Z",
          },
        ],
      },
    });

    expect(createMilestoneIdempotentMock).not.toHaveBeenCalled();
  });

  it("returns no milestone id when the milestone already exists (safe webhook re-delivery)", async () => {
    getBuilderProjectsMock.mockResolvedValueOnce([
      {
        id: "proj-1",
        githubRepoUrl: "https://github.com/a/r",
      },
    ] as never);
    createMilestoneIdempotentMock.mockResolvedValueOnce({
      id: "ms_existing",
      created: false,
    });

    const result = await normalizeGitHub({
      event: "push",
      deliveryId: "d-ms-dup",
      body: {
        sender: { login: "alice" },
        repository: { html_url: "https://github.com/a/r", name: "r" },
        commits: [
          {
            id: "sha-dup",
            message: "[ship] same commit re-delivered",
            timestamp: "2026-05-20T12:00:00Z",
          },
        ],
      },
    });

    expect(createMilestoneIdempotentMock).toHaveBeenCalledTimes(1);
    expect(result.milestoneIds).toEqual([]);
  });

  it("uses deterministic ids so re-delivery would target the same doc", async () => {
    getBuilderProjectsMock.mockResolvedValue([
      {
        id: "proj-1",
        githubRepoUrl: "https://github.com/a/r",
      },
    ] as never);

    const body = {
      sender: { login: "alice" },
      repository: { html_url: "https://github.com/a/r", name: "r" },
      commits: [
        {
          id: "sha-stable",
          message: "[launch] v2",
          timestamp: "2026-05-20T12:00:00Z",
        },
      ],
    };

    await normalizeGitHub({ event: "push", deliveryId: "first", body });
    const firstId = createMilestoneIdempotentMock.mock.calls[0]![1];

    createMilestoneIdempotentMock.mockClear();
    await normalizeGitHub({ event: "push", deliveryId: "second", body });
    const secondId = createMilestoneIdempotentMock.mock.calls[0]![1];

    expect(firstId).toBe(secondId);
  });

  it("continues processing other commits if one milestone write throws", async () => {
    getBuilderProjectsMock.mockResolvedValueOnce([
      {
        id: "proj-1",
        githubRepoUrl: "https://github.com/a/r",
      },
    ] as never);
    createMilestoneIdempotentMock
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce({ id: "ms_ok", created: true });

    const result = await normalizeGitHub({
      event: "push",
      deliveryId: "d-ms-resilient",
      body: {
        sender: { login: "alice" },
        repository: { html_url: "https://github.com/a/r", name: "r" },
        commits: [
          {
            id: "sha-bad",
            message: "[ship] explodes",
            timestamp: "2026-05-20T12:00:00Z",
          },
          {
            id: "sha-good",
            message: "[ship] succeeds",
            timestamp: "2026-05-20T12:01:00Z",
          },
        ],
      },
    });

    expect(createMilestoneIdempotentMock).toHaveBeenCalledTimes(2);
    expect(result.milestoneIds).toEqual(["ms_ok"]);
  });
});

describe("normalizeGitHub — release", () => {
  it("creates release WorkEntry and enqueues coach draft", async () => {
    const result = await normalizeGitHub({
      event: "release",
      deliveryId: "d-rel",
      body: {
        sender: { login: "alice" },
        repository: { html_url: "https://github.com/a/r", name: "r" },
        release: {
          id: 42,
          tag_name: "v1.0.0",
          name: "Initial release",
          published_at: "2026-04-02T00:00:00Z",
        },
      },
    });

    expect(result.status).toBe("ok");
    expect(result.workEntryIds).toEqual(["we_release:42"]);
    expect(enqueueMock).toHaveBeenCalledWith(
      "agent.coach.draft",
      expect.objectContaining({ reason: "release" }),
    );
  });
});

describe("normalizeGitHub — deployment_status", () => {
  it("marks project live on success state", async () => {
    await normalizeGitHub({
      event: "deployment_status",
      deliveryId: "d-dep",
      body: {
        sender: { login: "alice" },
        deployment_status: { state: "success" },
      },
    });
    expect(updateBuilderMock).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({ projectUrlStatus: "live" }),
    );
  });

  it("marks project down on failure state", async () => {
    await normalizeGitHub({
      event: "deployment_status",
      deliveryId: "d-dep-fail",
      body: {
        sender: { login: "alice" },
        deployment_status: { state: "failure" },
      },
    });
    expect(updateBuilderMock).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({ projectUrlStatus: "down" }),
    );
  });
});
