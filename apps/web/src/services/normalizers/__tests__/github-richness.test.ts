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
      { id: "builder-1", data: () => ({ githubAutoLog: true }) },
    ] as Array<{ id: string; data: () => Record<string, unknown> }>,
  };
  return {
    getBuilderProjectsMock: vi.fn(async () => [] as unknown[]),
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
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: () => ({
      where: () => ({
        limit: () => ({ get: async () => builderQuerySnap }),
      }),
    }),
  },
}));

// Imported after mocks. The richness service is real (pure mappers); only the
// create/fetch boundaries above are mocked.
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

describe("normalizeGitHub — pull_request", () => {
  it("creates a github_pr entry on a merged PR; title = PR title, occurredAt = merged_at", async () => {
    const result = await normalizeGitHub({
      event: "pull_request",
      deliveryId: "d-pr",
      body: {
        sender: { login: "alice" },
        action: "closed",
        repository: {
          html_url: "https://github.com/a/r",
          name: "r",
          full_name: "a/r",
        },
        pull_request: {
          number: 7,
          title: "Add OAuth login",
          html_url: "https://github.com/a/r/pull/7",
          merged: true,
          merged_at: "2026-04-10T00:00:00Z",
        },
      },
    });

    expect(result.status).toBe("ok");
    expect(result.workEntryIds).toEqual(["we_pr:a/r#7"]);

    const [builderArg, refArg, data] =
      createWorkEntryIdempotentMock.mock.calls.at(-1)!;
    expect(builderArg).toBe("builder-1");
    expect(refArg).toBe("pr:a/r#7");
    expect(data.source).toBe("github_pr");
    expect(data.title).toBe("Add OAuth login");
    expect(data.visibility).toBe("private");
    expect((data.occurredAt as Date).toISOString()).toBe(
      "2026-04-10T00:00:00.000Z",
    );
    expect(data.githubData).toMatchObject({ repoName: "r" });
  });

  it("skips an opened (not yet merged) PR", async () => {
    const result = await normalizeGitHub({
      event: "pull_request",
      deliveryId: "d-pr-open",
      body: {
        sender: { login: "alice" },
        action: "opened",
        repository: { full_name: "a/r", name: "r" },
        pull_request: { number: 8, title: "WIP", merged: false },
      },
    });
    expect(result.status).toBe("skipped");
    expect(result.skipReason).toBe("pr-not-merged");
    expect(createWorkEntryIdempotentMock).not.toHaveBeenCalled();
  });

  it("links the PR entry to a matching project (via githubRepoUrl)", async () => {
    getBuilderProjectsMock.mockResolvedValueOnce([
      { id: "proj-1", githubRepoUrl: "https://github.com/a/r" },
    ] as never);

    await normalizeGitHub({
      event: "pull_request",
      deliveryId: "d-pr-proj",
      body: {
        sender: { login: "alice" },
        action: "closed",
        repository: { full_name: "a/r", name: "r" },
        pull_request: {
          number: 9,
          title: "Ship dashboard",
          merged: true,
          merged_at: "2026-04-11T00:00:00Z",
        },
      },
    });

    const data = createWorkEntryIdempotentMock.mock.calls.at(-1)![2];
    expect(data.projectId).toBe("proj-1");
  });

  it("links the PR entry to a project via evidenceBindings.githubRepo (owner/repo form)", async () => {
    getBuilderProjectsMock.mockResolvedValueOnce([
      { id: "proj-2", evidenceBindings: { githubRepo: "a/r" } },
    ] as never);

    await normalizeGitHub({
      event: "pull_request",
      deliveryId: "d-pr-bind",
      body: {
        sender: { login: "alice" },
        action: "closed",
        repository: { full_name: "a/r", name: "r" },
        pull_request: {
          number: 10,
          title: "Bind repo",
          merged: true,
          merged_at: "2026-04-12T00:00:00Z",
        },
      },
    });

    const data = createWorkEntryIdempotentMock.mock.calls.at(-1)![2];
    expect(data.projectId).toBe("proj-2");
  });

  it("is idempotent: a duplicate merged PR (created:false) reports skipped", async () => {
    createWorkEntryIdempotentMock.mockResolvedValueOnce({
      id: "we_pr:a/r#7",
      created: false,
    });

    const result = await normalizeGitHub({
      event: "pull_request",
      deliveryId: "d-pr-dup",
      body: {
        sender: { login: "alice" },
        action: "closed",
        repository: { full_name: "a/r", name: "r" },
        pull_request: {
          number: 7,
          title: "Add OAuth login",
          merged: true,
          merged_at: "2026-04-10T00:00:00Z",
        },
      },
    });

    expect(result.status).toBe("skipped");
    expect(result.skipReason).toBe("duplicate-pr");
    expect(result.workEntryIds).toEqual([]);
  });
});

describe("normalizeGitHub — issues", () => {
  it("creates a github_issue entry on close; title carries the issue title, occurredAt = closed_at", async () => {
    const result = await normalizeGitHub({
      event: "issues",
      deliveryId: "d-iss",
      body: {
        sender: { login: "alice" },
        action: "closed",
        repository: { full_name: "a/r", name: "r" },
        issue: {
          number: 3,
          title: "Fix race condition",
          state: "closed",
          created_at: "2026-04-01T00:00:00Z",
          closed_at: "2026-04-05T00:00:00Z",
        },
      },
    });

    expect(result.status).toBe("ok");
    expect(result.workEntryIds).toEqual(["we_issue:a/r#3:closed"]);

    const [, refArg, data] = createWorkEntryIdempotentMock.mock.calls.at(-1)!;
    expect(refArg).toBe("issue:a/r#3:closed");
    expect(data.source).toBe("github_issue");
    expect(data.title).toContain("Fix race condition");
    expect((data.occurredAt as Date).toISOString()).toBe(
      "2026-04-05T00:00:00.000Z",
    );
  });

  it("creates an entry on open with occurredAt = created_at", async () => {
    await normalizeGitHub({
      event: "issues",
      deliveryId: "d-iss-open",
      body: {
        sender: { login: "alice" },
        action: "opened",
        repository: { full_name: "a/r", name: "r" },
        issue: {
          number: 4,
          title: "Add export",
          state: "open",
          created_at: "2026-04-02T00:00:00Z",
        },
      },
    });

    const [, refArg, data] = createWorkEntryIdempotentMock.mock.calls.at(-1)!;
    expect(refArg).toBe("issue:a/r#4:opened");
    expect((data.occurredAt as Date).toISOString()).toBe(
      "2026-04-02T00:00:00.000Z",
    );
  });

  it("keeps open and close as distinct, non-colliding entries (per-action ref)", async () => {
    const body = {
      sender: { login: "alice" },
      repository: { full_name: "a/r", name: "r" },
      issue: {
        number: 5,
        title: "Same issue",
        created_at: "2026-04-02T00:00:00Z",
        closed_at: "2026-04-06T00:00:00Z",
      },
    };

    await normalizeGitHub({
      event: "issues",
      deliveryId: "open",
      body: { ...body, action: "opened" },
    });
    const openRef = createWorkEntryIdempotentMock.mock.calls.at(-1)![1];

    await normalizeGitHub({
      event: "issues",
      deliveryId: "close",
      body: {
        ...body,
        action: "closed",
        issue: { ...body.issue, state: "closed" },
      },
    });
    const closeRef = createWorkEntryIdempotentMock.mock.calls.at(-1)![1];

    expect(openRef).toBe("issue:a/r#5:opened");
    expect(closeRef).toBe("issue:a/r#5:closed");
    expect(openRef).not.toBe(closeRef);
  });

  it("skips an issue payload that is actually a PR", async () => {
    const result = await normalizeGitHub({
      event: "issues",
      deliveryId: "d-iss-pr",
      body: {
        sender: { login: "alice" },
        action: "closed",
        repository: { full_name: "a/r", name: "r" },
        issue: {
          number: 6,
          title: "looks like an issue but is a PR",
          pull_request: { url: "x" },
          created_at: "2026-04-02T00:00:00Z",
          closed_at: "2026-04-06T00:00:00Z",
        },
      },
    });
    expect(result.status).toBe("skipped");
    expect(result.skipReason).toBe("issue-is-pr");
    expect(createWorkEntryIdempotentMock).not.toHaveBeenCalled();
  });

  it("ignores non-open/close actions (e.g. labeled)", async () => {
    const result = await normalizeGitHub({
      event: "issues",
      deliveryId: "d-iss-label",
      body: {
        sender: { login: "alice" },
        action: "labeled",
        repository: { full_name: "a/r", name: "r" },
        issue: { number: 7, title: "x", created_at: "2026-04-02T00:00:00Z" },
      },
    });
    expect(result.status).toBe("skipped");
    expect(createWorkEntryIdempotentMock).not.toHaveBeenCalled();
  });
});
