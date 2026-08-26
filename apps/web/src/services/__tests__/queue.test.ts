// oxlint-disable anti-slop/no-module-mocking -- isolate Firestore queue state transitions with deterministic documents.
import { beforeEach, describe, expect, it, vi } from "vitest";

interface StoredJob {
  id: string;
  data: Record<string, unknown>;
}

interface StoredJobDocument {
  id: string;
  ref: { id: string };
  data: () => Record<string, unknown>;
}

const {
  mockAdd,
  mockCreate,
  mockUpdate,
  mockQueryGet,
  mockTransactionGet,
  mockTransactionUpdate,
  jobs,
} = vi.hoisted(() => {
  const jobs = new Map<string, StoredJob>();
  const mockAdd = vi.fn(async () => ({ id: "generated-job" }));
  const mockCreate = vi.fn(async () => undefined);
  const mockUpdate = vi.fn(async () => undefined);
  const mockQueryGet = vi.fn(async () => ({ docs: [] as StoredJobDocument[] }));
  const mockTransactionGet = vi.fn(async (ref: { id: string }) => {
    const job = jobs.get(ref.id);
    return { data: () => job?.data };
  });
  const mockTransactionUpdate = vi.fn();
  return {
    jobs,
    mockAdd,
    mockCreate,
    mockUpdate,
    mockQueryGet,
    mockTransactionGet,
    mockTransactionUpdate,
  };
});

const query = {
  where: vi.fn(() => query),
  orderBy: vi.fn(() => query),
  limit: vi.fn(() => query),
  get: mockQueryGet,
};

const collection = {
  add: mockAdd,
  doc: vi.fn((id: string) => ({
    id,
    create: mockCreate,
    update: mockUpdate,
  })),
  where: vi.fn(() => query),
};

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: () => "SERVER_TIMESTAMP",
  },
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: vi.fn(() => collection),
    runTransaction: vi.fn(async (callback: (tx: unknown) => unknown) =>
      callback({
        get: mockTransactionGet,
        update: mockTransactionUpdate,
      }),
    ),
  },
}));

import { drainOnce, enqueue } from "../queue";

function documentFor(job: StoredJob): StoredJobDocument {
  return {
    id: job.id,
    ref: { id: job.id },
    data: () => job.data,
  };
}

function setQueryJobs(...records: StoredJob[]): void {
  jobs.clear();
  records.forEach((record) => jobs.set(record.id, record));
  mockQueryGet.mockResolvedValue({ docs: records.map(documentFor) });
}

function pendingJob(
  id: string,
  overrides: Partial<StoredJob["data"]> = {},
): StoredJob {
  return {
    id,
    data: {
      topic: "evidence.normalize",
      payload: { source: "test" },
      status: "pending",
      attempts: 0,
      maxAttempts: 3,
      availableAt: new Date("2026-08-25T12:00:00Z"),
      createdAt: new Date("2026-08-25T11:00:00Z"),
      updatedAt: new Date("2026-08-25T11:00:00Z"),
      ...overrides,
    },
  };
}

describe("queue service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    jobs.clear();
    mockAdd.mockResolvedValue({ id: "generated-job" });
    mockCreate.mockResolvedValue(undefined);
    mockUpdate.mockResolvedValue(undefined);
    mockQueryGet.mockResolvedValue({ docs: [] });
    mockTransactionGet.mockImplementation(async (ref: { id: string }) => {
      const job = jobs.get(ref.id);
      return { data: () => job?.data };
    });
    vi.useRealTimers();
  });

  it("enqueues generated and caller-keyed jobs with scheduling options", async () => {
    await expect(
      enqueue("metric.rollup", { builderId: "builder-1" }),
    ).resolves.toBe("generated-job");
    expect(mockAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        topic: "metric.rollup",
        payload: { builderId: "builder-1" },
        status: "pending",
        attempts: 0,
        maxAttempts: 3,
      }),
    );

    await expect(
      enqueue(
        "agent.coach.draft",
        { workEntryId: "entry-1" },
        { id: "stable-job", delaySeconds: 30, maxAttempts: 5 },
      ),
    ).resolves.toBe("stable-job");
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        topic: "agent.coach.draft",
        maxAttempts: 5,
        availableAt: expect.any(Date),
      }),
    );
  });

  it("treats duplicate stable ids as idempotent but propagates other write failures", async () => {
    mockCreate.mockRejectedValueOnce(
      Object.assign(new Error("already stored"), { code: 6 }),
    );
    await expect(
      enqueue("evidence.normalize", {}, { id: "stable-job" }),
    ).resolves.toBe("stable-job");

    mockCreate.mockRejectedValueOnce(
      Object.assign(new Error("permission denied"), {
        code: "permission-denied",
      }),
    );
    await expect(
      enqueue("evidence.normalize", {}, { id: "forbidden-job" }),
    ).rejects.toThrow("permission denied");
  });

  it("claims a pending job, passes hydrated data to the handler, and completes it", async () => {
    const record = pendingJob("job-1", {
      availableAt: { toDate: () => new Date("2026-08-25T12:00:00Z") },
      createdAt: "malformed-created-at",
      updatedAt: new Date("2026-08-25T11:05:00Z"),
      dlq: true,
    });
    setQueryJobs(record);
    const handler = vi.fn(async () => undefined);

    await expect(
      drainOnce("evidence.normalize", handler, { maxJobs: 1 }),
    ).resolves.toEqual({ claimed: 1, completed: 1, failed: 0, retried: 0 });
    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "job-1",
        payload: { source: "test" },
        status: "pending",
        availableAt: expect.any(Date),
        createdAt: expect.any(Date),
        dlq: true,
      }),
    );
    expect(mockTransactionUpdate).toHaveBeenCalledWith(
      { id: "job-1" },
      expect.objectContaining({ status: "running" }),
    );
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ status: "completed" }),
    );
  });

  it("skips stale claimed records and stops cleanly when no pending work exists", async () => {
    const stale = pendingJob("stale", { status: "running" });
    const pending = pendingJob("pending");
    setQueryJobs(stale, pending);
    const handler = vi.fn(async () => undefined);

    const result = await drainOnce("evidence.normalize", handler, {
      maxJobs: 1,
    });

    expect(result).toMatchObject({ claimed: 1, completed: 1 });
    expect(handler).toHaveBeenCalledWith(expect.objectContaining({ id: "pending" }));

    setQueryJobs();
    await expect(
      drainOnce("evidence.normalize", handler),
    ).resolves.toEqual({ claimed: 0, completed: 0, failed: 0, retried: 0 });
  });

  it("requeues handler failures with exponential backoff and preserves the error", async () => {
    vi.setSystemTime(new Date("2026-08-25T12:00:00Z"));
    setQueryJobs(pendingJob("retry-job"));
    const handler = vi.fn(async () => {
      throw new Error("temporary provider outage");
    });

    await expect(
      drainOnce("evidence.normalize", handler, { maxJobs: 1 }),
    ).resolves.toEqual({ claimed: 1, completed: 0, failed: 0, retried: 1 });
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "pending",
        attempts: 1,
        lastError: "temporary provider outage",
        availableAt: new Date("2026-08-25T12:02:00Z"),
      }),
    );
  });

  it("dead-letters exhausted jobs and stringifies non-Error failures", async () => {
    setQueryJobs(pendingJob("failed-job", { attempts: 2, maxAttempts: 3 }));
    const handler = vi.fn(() =>
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- exercise provider SDKs that reject with non-Error values.
      Promise.reject("provider returned no body"),
    );

    await expect(
      drainOnce("evidence.normalize", handler, { maxJobs: 1 }),
    ).resolves.toEqual({ claimed: 1, completed: 0, failed: 1, retried: 0 });
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "failed",
        attempts: 3,
        lastError: "provider returned no body",
      }),
    );
  });

  it("honors a passed deadline and propagates queue reads and completion failures", async () => {
    await expect(
      drainOnce("evidence.normalize", vi.fn(), { deadlineMs: -1 }),
    ).resolves.toEqual({ claimed: 0, completed: 0, failed: 0, retried: 0 });

    mockQueryGet.mockRejectedValueOnce(new Error("query unavailable"));
    await expect(drainOnce("evidence.normalize", vi.fn())).rejects.toThrow(
      "query unavailable",
    );

    setQueryJobs(pendingJob("completion-failure"));
    mockUpdate.mockRejectedValueOnce(new Error("write unavailable"));
    await expect(
      drainOnce("evidence.normalize", vi.fn(async () => undefined), {
        maxJobs: 1,
      }),
    ).resolves.toEqual({ claimed: 1, completed: 0, failed: 0, retried: 1 });
    expect(mockUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        status: "pending",
        lastError: "write unavailable",
      }),
    );
  });
});
