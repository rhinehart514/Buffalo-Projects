import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { adminDb } from "@/services/firebaseAdmin";
import { createFirestoreFixture } from "@/test/firestoreFixture";

import {
  createDraftFromInbound,
  normalizeInboundItem,
} from "../inboundWebhook";

describe("normalizeInboundItem", () => {
  it("requires a title (never fabricates)", () => {
    expect(normalizeInboundItem({})).toBeNull();
    expect(normalizeInboundItem({ title: "   " })).toBeNull();
    expect(normalizeInboundItem({ url: "https://x.com" })).toBeNull();
  });

  it("normalizes a full item", () => {
    const item = normalizeInboundItem({
      title: "  Shipped v2  ",
      url: "https://example.com/v2",
      occurredAt: "2026-06-14T15:00:00Z",
      sourceRef: "changelog-v2",
    });
    expect(item).toEqual({
      title: "Shipped v2",
      url: "https://example.com/v2",
      occurredAt: new Date("2026-06-14T15:00:00Z"),
      sourceRef: "changelog-v2",
    });
  });

  it("drops a non-http URL and uses the current time when the occurrence is invalid or omitted", () => {
    vi.useFakeTimers();
    const now = new Date("2026-06-14T15:00:00Z");
    vi.setSystemTime(now);
    try {
      for (const occurredAt of [undefined, "not-a-date"]) {
        const item = normalizeInboundItem({
          title: "x",
          url: "javascript:alert(1)",
          occurredAt,
        });
        expect(item?.url).toBeUndefined();
        expect(item?.occurredAt).toEqual(now);
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it("derives a stable sourceRef hash when none supplied (idempotent retries)", () => {
    const body = {
      title: "Same item",
      url: "https://x.com/a",
      occurredAt: "2026-06-14T15:00:00Z",
    };
    const a = normalizeInboundItem(body);
    const b = normalizeInboundItem(body);
    expect(a?.sourceRef).toBe(b?.sourceRef);
    expect(a?.sourceRef).toHaveLength(32);
    for (const change of [
      { title: "Different item" },
      { url: "https://x.com/b" },
      { occurredAt: "2026-06-15T15:00:00Z" },
    ]) {
      expect(normalizeInboundItem({ ...body, ...change })?.sourceRef).not.toBe(
        a?.sourceRef,
      );
    }
  });

  it("keeps fallback sourceRef stable when a delivery omits occurredAt", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-06-14T15:00:00Z"));
      const first = normalizeInboundItem({
        title: "Same item",
        url: "https://x.com/a",
      });

      vi.setSystemTime(new Date("2026-06-14T15:00:01Z"));
      const retry = normalizeInboundItem({
        title: "Same item",
        url: "https://x.com/a",
      });

      expect(retry?.sourceRef).toBe(first?.sourceRef);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("createDraftFromInbound (write-trust)", () => {
  let fixture: ReturnType<typeof createFirestoreFixture>;

  beforeEach(() => {
    fixture = createFirestoreFixture();
    fixture.seed("builders/builder-1", { status: "active" });
    for (const method of ["collection", "runTransaction"] as const) {
      Object.defineProperty(adminDb, method, {
        configurable: true,
        value: fixture.db[method],
      });
    }
  });
  afterEach(() => {
    Reflect.deleteProperty(adminDb, "collection");
    Reflect.deleteProperty(adminDb, "runTransaction");
  });

  it("persists incoming work as a private review draft with its source evidence", async () => {
    const occurredAt = new Date("2026-06-14T15:00:00Z");
    const result = await createDraftFromInbound("builder-1", {
      title: "Shipped v2",
      url: "https://example.com/v2",
      occurredAt,
      sourceRef: "changelog-v2",
    });

    expect(result.created).toBe(true);
    expect(
      fixture.values.get(`builders/builder-1/workEntries/${result.id}`),
    ).toMatchObject({
      builderId: "builder-1",
      title: "Shipped v2",
      source: "webhook",
      sourceRef: "changelog-v2",
      visibility: "private",
      agentDrafted: true,
      occurredAt,
      dateKey: "2026-06-14",
      evidenceLinks: ["https://example.com/v2"],
    });
    expect(
      [...fixture.values.keys()].filter((path) =>
        path.includes("/workEntries/"),
      ),
    ).toEqual([`builders/builder-1/workEntries/${result.id}`]);
  });

  it("rejects a disabled Builder without leaving a draft behind", async () => {
    fixture.seed("builders/builder-1", { status: "suspended" });
    await expect(
      createDraftFromInbound("builder-1", {
        title: "Shipped v2",
        occurredAt: new Date("2026-06-14T15:00:00Z"),
        sourceRef: "changelog-v2",
      }),
    ).rejects.toMatchObject({ status: 403 });
    expect(fixture.created).toEqual([]);
    expect([...fixture.values.keys()]).toEqual(["builders/builder-1"]);
  });
});
