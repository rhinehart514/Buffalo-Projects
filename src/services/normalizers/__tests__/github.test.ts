import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  getBuilderProjectsMock,
  updateBuilderMock,
  createWorkEntryIdempotentMock,
  enqueueMock,
  builderQuerySnap,
} = vi.hoisted(() => {
  const snap = {
    empty: false,
    docs: [{ id: "builder-1" }] as Array<{ id: string }>,
  };
  return {
    getBuilderProjectsMock: vi.fn(async () => []),
    updateBuilderMock: vi.fn(async () => {}),
    createWorkEntryIdempotentMock: vi.fn(async (_b: string, ref: string) => ({
      id: `we_${ref}`,
      created: true,
    })),
    enqueueMock: vi.fn(async () => "job-id"),
    builderQuerySnap: snap,
  };
});

vi.mock("@/services/acceleratorService", () => ({
  getBuilderProjects: getBuilderProjectsMock,
  updateBuilder: updateBuilderMock,
}));

vi.mock("@/services/workEntryService", () => ({
  createWorkEntryIdempotent: createWorkEntryIdempotentMock,
}));

vi.mock("@/services/queue", () => ({
  enqueue: enqueueMock,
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
  updateBuilderMock.mockClear();
  createWorkEntryIdempotentMock.mockClear();
  enqueueMock.mockClear();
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
