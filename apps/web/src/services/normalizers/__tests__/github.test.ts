import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  getBuilderProjectsMock,
  updateBuilderMock,
  createRawWorkEventIdempotentMock,
  createWorkEntryIdempotentMock,
  enqueueMock,
  builderQuerySnap,
} = vi.hoisted(() => {
  const snap = {
    empty: false,
    docs: [
      {
        id: "builder-1",
        data: () => ({ githubAutoLog: true }),
      },
    ] as Array<{ id: string; data: () => Record<string, unknown> }>,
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
  builderQuerySnap.empty = false;
  builderQuerySnap.docs = [
    { id: "builder-1", data: () => ({ githubAutoLog: true }) },
  ];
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

  it("does not ingest when GitHub auto-log is disabled", async () => {
    builderQuerySnap.docs = [
      { id: "builder-1", data: () => ({ githubAutoLog: false }) },
    ];

    const result = await normalizeGitHub({
      event: "push",
      deliveryId: "d-disabled",
      body: {
        sender: { login: "alice" },
        repository: { html_url: "https://github.com/a/r", name: "r" },
        commits: [{ id: "sha", message: "ship" }],
      },
    });

    expect(result).toMatchObject({
      status: "skipped",
      skipReason: "auto-log-disabled",
    });
    expect(createWorkEntryIdempotentMock).not.toHaveBeenCalled();
  });

  it("does not ingest a repository outside the selected sync set", async () => {
    builderQuerySnap.docs = [
      {
        id: "builder-1",
        data: () => ({
          githubAutoLog: true,
          githubSyncRepos: ["https://github.com/a/selected"],
        }),
      },
    ];

    const result = await normalizeGitHub({
      event: "push",
      deliveryId: "d-unselected",
      body: {
        sender: { login: "alice" },
        repository: { html_url: "https://github.com/a/other", name: "other" },
        commits: [{ id: "sha", message: "ship" }],
      },
    });

    expect(result).toMatchObject({
      status: "skipped",
      skipReason: "repo-not-selected",
    });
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

  it("carries a shipped narrative on the work entry for a [ship]-tagged commit", async () => {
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
    // Storage convergence: the [ship] commit's own work entry carries the
    // narrative — no separate milestone record is written.
    const [builderArg, refArg, data] =
      createWorkEntryIdempotentMock.mock.calls.at(-1)!;
    expect(builderArg).toBe("builder-1");
    expect(refArg).toBe("sha-ms"); // deterministic ref = commit sha
    expect(data.narrative).toEqual({
      shipped: "auth flow live for 50 users",
      learned: "",
      next: "",
    });
    expect(data.sourceRef).toBe("sha-ms");
    expect(data.source).toBe("github_commit");
    expect(data.visibility).toBe("private");
    // A tagged commit still enqueues a coach draft to enrich the narrative.
    expect(enqueueMock).toHaveBeenCalledWith(
      "agent.coach.draft",
      expect.objectContaining({ workEntryId: "we_sha-ms" }),
    );
  });

  it("does not add a narrative to untagged commits", async () => {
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

    const data = createWorkEntryIdempotentMock.mock.calls.at(-1)![2];
    expect(data.narrative).toBeUndefined();
  });

  it("marks a [ship] commit as narrative even without a project match", async () => {
    // No project list — repo URL won't match, but the entry is still
    // milestone-grade (narrative no longer requires a linked project).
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

    const data = createWorkEntryIdempotentMock.mock.calls.at(-1)![2];
    expect(data.narrative).toEqual({
      shipped: "launched",
      learned: "",
      next: "",
    });
    expect(data.projectId).toBeUndefined();
  });

  it("uses the commit sha as the deterministic work-entry ref so re-delivery targets the same doc", async () => {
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
    const firstRef = createWorkEntryIdempotentMock.mock.calls.at(-1)![1];

    createWorkEntryIdempotentMock.mockClear();
    await normalizeGitHub({ event: "push", deliveryId: "second", body });
    const secondRef = createWorkEntryIdempotentMock.mock.calls.at(-1)![1];

    expect(firstRef).toBe(secondRef);
    expect(firstRef).toBe("sha-stable");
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
