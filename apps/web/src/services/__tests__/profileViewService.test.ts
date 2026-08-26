// oxlint-disable anti-slop/no-module-mocking -- isolate notification aggregation from Firestore and logging.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  fakeAdminDb,
  transaction,
  aggregationRef,
  notificationRef,
  queryBuilder,
  logger,
} = vi.hoisted(() => {
  const aggregationRef = { id: "builder-a_2026-08-25" };
  const notificationRef = { id: "notification-1" };
  const transaction = {
    get: vi.fn(async () => ({ exists: false, data: () => undefined })),
    set: vi.fn(),
    update: vi.fn(),
  };
  const queryBuilder = {
    where: vi.fn(),
    orderBy: vi.fn(),
    get: vi.fn(async () => ({ docs: [] })),
  };
  queryBuilder.where.mockReturnValue(queryBuilder);
  queryBuilder.orderBy.mockReturnValue(queryBuilder);
  const aggregations = {
    doc: vi.fn(() => aggregationRef),
    where: vi.fn(() => queryBuilder),
  };
  const notifications = { doc: vi.fn(() => notificationRef) };
  const fakeAdminDb = {
    collection: vi.fn((name: string) =>
      name === "profile_view_aggregations" ? aggregations : notifications,
    ),
    runTransaction: vi.fn(
      async (callback: (tx: typeof transaction) => Promise<void>) =>
        callback(transaction),
    ),
  };
  const logger = { error: vi.fn(), warn: vi.fn() };
  return {
    fakeAdminDb,
    transaction,
    aggregationRef,
    notificationRef,
    queryBuilder,
    logger,
  };
});

vi.mock("@/services/firebaseAdmin", () => ({ adminDb: fakeAdminDb }));
vi.mock("@/utils/logger", () => ({ logger }));

import {
  createViewNotification,
  getRecentViewAggregations,
} from "../profileViewService";

const baseInput = {
  builderId: "builder-a",
  handle: "builder-a",
  viewerId: "viewer-1",
  viewerName: "Alex",
  viewerRole: "employer",
  viewerAvatarUrl: "https://example.com/avatar.png",
};

describe("profile view notification aggregation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    transaction.get.mockResolvedValue({ exists: false, data: () => undefined });
    queryBuilder.get.mockResolvedValue({ docs: [] });
  });

  it("creates a first-view aggregation and a privacy-safe known-viewer notification", async () => {
    await createViewNotification(baseInput);

    expect(transaction.set).toHaveBeenCalledTimes(2);
    expect(transaction.set.mock.calls[0]?.[0]).toBe(aggregationRef);
    expect(transaction.set.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({
        builderId: "builder-a",
        handle: "builder-a",
        viewCount: 1,
        uniqueViewerIds: ["viewer-1"],
        notificationCreated: false,
      }),
    );
    expect(transaction.set.mock.calls[1]?.[0]).toBe(notificationRef);
    expect(transaction.set.mock.calls[1]?.[1]).toEqual(
      expect.objectContaining({
        userId: "builder-a",
        actorId: "viewer-1",
        actorName: "Alex",
        message: "Alex (Employer) viewed your profile",
        link: "/b/builder-a",
        viewCount: 1,
        read: false,
      }),
    );
    expect(transaction.update).toHaveBeenCalledWith(aggregationRef, {
      notificationCreated: true,
    });
  });

  it("handles anonymous first views without exposing identity fields", async () => {
    await createViewNotification({
      ...baseInput,
      viewerId: null,
      viewerName: null,
      viewerRole: null,
      viewerAvatarUrl: null,
    });

    expect(transaction.set.mock.calls[1]?.[1]).toEqual(
      expect.objectContaining({
        actorId: "anonymous",
        actorName: "Someone",
        actorAvatarUrl: null,
        message: "Someone viewed your profile",
      }),
    );
  });

  it("deduplicates an existing viewer and notifies at the next threshold", async () => {
    transaction.get.mockResolvedValue({
      exists: true,
      data: () => ({ viewCount: 2, uniqueViewerIds: ["viewer-1"] }),
    });

    await createViewNotification({ ...baseInput, viewerRole: "unknown" });

    expect(transaction.set).toHaveBeenCalledTimes(2);
    expect(transaction.set.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({ viewCount: 3, uniqueViewerIds: ["viewer-1"] }),
    );
    expect(transaction.set.mock.calls[1]?.[1]).toEqual(
      expect.objectContaining({
        message: "3 people viewed your profile today",
      }),
    );
  });

  it("updates an existing aggregation without notifying between thresholds", async () => {
    transaction.get.mockResolvedValue({
      exists: true,
      data: () => ({ viewCount: 3, uniqueViewerIds: ["viewer-1"] }),
    });

    await createViewNotification({ ...baseInput, viewerId: "viewer-2" });

    expect(transaction.set).toHaveBeenCalledTimes(1);
    expect(transaction.set.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({
        viewCount: 4,
        uniqueViewerIds: ["viewer-1", "viewer-2"],
      }),
    );
    expect(transaction.update).not.toHaveBeenCalled();
  });

  it("swallows database failures after logging instead of blocking profile views", async () => {
    fakeAdminDb.runTransaction.mockRejectedValueOnce(
      new Error("Firestore unavailable"),
    );

    await expect(createViewNotification(baseInput)).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledWith(
      "Failed to create view notification",
      expect.any(Error),
    );
  });

  it("returns recent aggregations using the date query and maps document data", async () => {
    const aggregation = {
      builderId: "builder-a",
      handle: "builder-a",
      date: "2026-08-25",
      viewCount: 5,
      uniqueViewerIds: ["viewer-1"],
      notificationCreated: true,
    };
    queryBuilder.get.mockResolvedValueOnce({
      docs: [{ data: () => aggregation }],
    });

    await expect(getRecentViewAggregations("builder-a", 7)).resolves.toEqual([
      aggregation,
    ]);
    expect(queryBuilder.where).toHaveBeenCalledWith(
      "date",
      ">=",
      expect.stringMatching(/^2026-/),
    );
    expect(queryBuilder.orderBy).toHaveBeenCalledWith("date", "desc");
  });

  it("returns empty trend data for a missing index or other database error", async () => {
    queryBuilder.get.mockRejectedValueOnce(
      new Error("FAILED_PRECONDITION: The query requires an index"),
    );
    await expect(getRecentViewAggregations("builder-a")).resolves.toEqual([]);
    expect(logger.warn).toHaveBeenCalled();

    queryBuilder.get.mockRejectedValueOnce(new Error("Firestore unavailable"));
    await expect(getRecentViewAggregations("builder-a")).resolves.toEqual([]);
    expect(logger.error).toHaveBeenCalledWith(
      "Failed to get recent view aggregations",
      expect.any(Error),
    );
  });
});
