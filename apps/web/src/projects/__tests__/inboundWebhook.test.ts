import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockCreate } = vi.hoisted(() => ({ mockCreate: vi.fn() }));
vi.mock("@/projects/workEntries", () => ({
  createWorkEntryIdempotent: mockCreate,
}));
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

  it("drops a non-http url and defaults occurredAt to now", () => {
    const item = normalizeInboundItem({
      title: "x",
      url: "javascript:alert(1)",
    });
    expect(item?.url).toBeUndefined();
    expect(item?.occurredAt).toBeInstanceOf(Date);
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

describe("createDraftFromInbound (write-trust + idempotency)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCreate.mockResolvedValue({ id: "we_x", created: true });
  });

  it("forces a private, agent-drafted draft keyed on sourceRef", async () => {
    await createDraftFromInbound("builder-1", {
      title: "Shipped v2",
      url: "https://example.com/v2",
      occurredAt: new Date("2026-06-14T15:00:00Z"),
      sourceRef: "changelog-v2",
    });
    const [builderId, sourceRef, data] = mockCreate.mock.calls[0]!;
    expect(builderId).toBe("builder-1");
    expect(sourceRef).toBe("changelog-v2");
    expect(data.source).toBe("webhook");
    expect(data.visibility).toBe("private");
    expect(data.agentDrafted).toBe(true);
    expect(data.evidenceLinks).toEqual(["https://example.com/v2"]);
  });
});
