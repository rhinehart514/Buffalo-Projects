import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockCreate, mockGet, mockDocs } = vi.hoisted(() => {
  const docs: any[] = [];
  return {
    mockCreate: vi.fn(async () => {}),
    mockGet: vi.fn(async () => ({ docs })),
    mockDocs: docs,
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
  const query: Record<string, any> = {};
  query.orderBy = vi.fn(() => query);
  query.where = vi.fn(() => query);
  query.limit = vi.fn(() => query);
  query.get = mockGet;

  return {
    adminDb: {
      collection: vi.fn(() => ({
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({
            doc: vi.fn(() => ({ create: mockCreate })),
            orderBy: vi.fn(() => query),
          })),
        })),
      })),
    },
  };
});

import {
  createRawWorkEventIdempotent,
  getWorkActivityHeatMap,
  sourceGroupForRawEvent,
} from "../rawWorkEventService";

describe("rawWorkEventService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDocs.length = 0;
    mockGet.mockResolvedValue({ docs: mockDocs });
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
});
