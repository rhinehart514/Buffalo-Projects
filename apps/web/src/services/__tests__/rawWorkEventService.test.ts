// oxlint-disable anti-slop/no-module-mocking -- isolate private Firestore event storage and provider normalization.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockCreate, mockGet, mockDocs, mockQuery } = vi.hoisted(() => {
  const docs: Array<{ id: string; data: () => Record<string, unknown> }> = [];
  const query = {
    orderBy: vi.fn(() => query),
    where: vi.fn(() => query),
    limit: vi.fn(() => query),
    get: vi.fn(async () => ({ docs })),
  };
  return {
    mockCreate: vi.fn(async () => {}),
    mockGet: vi.fn(async () => ({ docs })),
    mockDocs: docs,
    mockQuery: query,
  };
});

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: () => "SERVER_TIMESTAMP",
  },
}));

vi.mock("@/services/normalizers/ids", () => ({
  rawWorkEventId: (builderId: string, source: string, sourceRef: string) =>
    `${builderId}-${source}-${sourceRef}`,
}));

vi.mock("@/services/firebaseAdmin", () => {
  return {
    adminDb: {
      collection: vi.fn(() => ({
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({
            doc: vi.fn(() => ({ create: mockCreate })),
            orderBy: vi.fn(() => mockQuery),
          })),
        })),
      })),
    },
  };
});

import {
  createRawWorkEventIdempotent,
  getRawWorkEvents,
  getWorkActivityHeatMap,
  sourceGroupForRawEvent,
} from "../rawWorkEventService";

describe("rawWorkEventService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDocs.length = 0;
    mockGet.mockResolvedValue({ docs: mockDocs });
    mockQuery.get.mockResolvedValue({ docs: mockDocs });
  });

  it("creates private idempotent raw events with sanitized provider data", async () => {
    const result = await createRawWorkEventIdempotent("builder-1", {
      source: "mcp_call",
      sourceRef: "operation-1",
      rawTitle: "Logged work",
      providerData: {
        authorization: "Bearer secret",
        prompt: "private prompt",
        safe: "kept",
        nested: { localPath: "C:/Users/example/project", count: 2 },
      },
    });

    expect(result).toEqual({
      id: "builder-1-mcp_call-operation-1",
      created: true,
    });
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        builderId: "builder-1",
        source: "mcp_call",
        sourceRef: "operation-1",
        extractionStatus: "pending",
        visibility: "private",
        providerData: expect.objectContaining({
          authorization: "[redacted]",
          prompt: "[redacted]",
          safe: "kept",
          nested: expect.objectContaining({
            localPath: "[redacted]",
            count: 2,
          }),
        }),
      }),
    );
  });

  it("returns created false for duplicate raw event writes", async () => {
    mockCreate.mockRejectedValueOnce(
      Object.assign(new Error("exists"), {
        code: "already-exists",
      }),
    );

    const result = await createRawWorkEventIdempotent("builder-1", {
      source: "manual",
      sourceRef: "same",
    });

    expect(result.created).toBe(false);
  });

  it("groups raw event sources for heat map rendering", () => {
    expect(sourceGroupForRawEvent("github_commit")).toBe("github");
    expect(sourceGroupForRawEvent("mcp_call")).toBe("mcp");
    expect(sourceGroupForRawEvent("cli_push")).toBe("cli");
    expect(sourceGroupForRawEvent("artifact_parse")).toBe("artifact");
    expect(sourceGroupForRawEvent("manual")).toBe("manual");
  });

  it("builds owner heat map days from private raw events", async () => {
    mockDocs.push({
      id: "event-1",
      data: () => ({
        builderId: "builder-1",
        source: "github_commit",
        sourceRef: "sha",
        dateKey: new Date().toISOString().slice(0, 10),
        occurredAt: new Date(),
        createdAt: new Date(),
        extractionStatus: "extracted",
        visibility: "private",
      }),
    });

    const heatMap = await getWorkActivityHeatMap("builder-1", { days: 1 });

    expect(heatMap).toHaveLength(1);
    expect(heatMap[0]).toMatchObject({
      total: 1,
      sources: expect.objectContaining({ github: 1 }),
    });
  });

  it("redacts bounded nested provider data and preserves event normalization fields", async () => {
    await createRawWorkEventIdempotent("builder-1", {
      source: "manual",
      sourceRef: "bounded",
      occurredAt: new Date("2026-05-12T12:00:00Z"),
      projectId: "project-1",
      extractionStatus: "extracted",
      providerData: {
        nested: {
          secretToken: "hidden",
          values: Array.from({ length: 25 }, (_, index) => index),
        },
        longText: "x".repeat(600),
        symbol: Symbol("safe"),
        callback: () => "not persisted",
      },
    });

    const payload = mockCreate.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(payload).toMatchObject({
      dateKey: "2026-05-12",
      projectId: "project-1",
      extractionStatus: "extracted",
      visibility: "private",
      providerData: expect.objectContaining({
        nested: expect.objectContaining({
          secretToken: "[redacted]",
          values: expect.any(Array),
        }),
        symbol: "[symbol:safe]",
        callback: "[function]",
      }),
    });
    const providerData = payload.providerData as Record<string, unknown>;
    expect((providerData["longText"] as string).length).toBe(503);
    expect(
      (providerData["nested"] as Record<string, unknown>)["values"],
    ).toHaveLength(20);
  });

  it("propagates non-duplicate database failures", async () => {
    mockCreate.mockRejectedValueOnce(
      Object.assign(new Error("permission denied"), {
        code: "permission-denied",
      }),
    );

    await expect(
      createRawWorkEventIdempotent("builder-1", {
        source: "manual",
        sourceRef: "forbidden",
      }),
    ).rejects.toThrow("permission denied");
  });

  it("hydrates raw events, applies source/date filters, and defaults malformed fields safely", async () => {
    mockDocs.push({
      id: "event-2",
      data: () => ({
        builderId: "builder-1",
        source: "cli_push",
        sourceRef: "push-1",
        occurredAt: "not-a-date",
        createdAt: "2026-05-12T12:00:00Z",
        extractionStatus: undefined,
        visibility: "public",
      }),
    });

    const from = new Date("2026-05-01T00:00:00Z");
    const to = new Date("2026-05-31T00:00:00Z");
    const events = await getRawWorkEvents("builder-1", {
      source: "cli_push",
      from,
      to,
      limit: 10,
    });

    expect(events).toMatchObject([
      {
        id: "event-2",
        builderId: "builder-1",
        source: "cli_push",
        sourceRef: "push-1",
        extractionStatus: "pending",
        visibility: "private",
      },
    ]);
    expect(events[0]?.occurredAt).toBeInstanceOf(Date);
    expect(mockQuery.where).toHaveBeenCalledWith("source", "==", "cli_push");
    expect(mockQuery.where).toHaveBeenCalledWith("occurredAt", ">=", from);
    expect(mockQuery.where).toHaveBeenCalledWith("occurredAt", "<=", to);
    expect(mockQuery.limit).toHaveBeenCalledWith(10);
  });

  it("clamps heat-map windows and keeps unknown dates in a manual bucket", async () => {
    mockDocs.push({
      id: "event-outside-window",
      data: () => ({
        builderId: "builder-1",
        source: "unknown-source",
        sourceRef: "manual-1",
        dateKey: "1900-01-01",
        occurredAt: new Date("1900-01-01T00:00:00Z"),
        createdAt: new Date("1900-01-01T00:00:00Z"),
      }),
    });

    const heatMap = await getWorkActivityHeatMap("builder-1", { days: 0 });

    expect(heatMap.length).toBe(2);
    expect(heatMap.find((day) => day.dateKey === "1900-01-01")).toMatchObject({
      dateKey: "1900-01-01",
      total: 1,
      sources: expect.objectContaining({ manual: 1 }),
    });
  });

  it("surfaces raw-event query failures to the owner boundary", async () => {
    mockQuery.get.mockRejectedValueOnce(new Error("Firestore unavailable"));

    await expect(getRawWorkEvents("builder-1")).rejects.toThrow(
      "Firestore unavailable",
    );
  });
});
