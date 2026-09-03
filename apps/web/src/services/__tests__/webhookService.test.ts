import { createHash } from "crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

// ── Hoisted mocks ────────────────────────────────────────────────────
const { mockCreate, mockWhere, mockGet, mockLimit } = vi.hoisted(() => ({
  mockCreate: vi.fn(),
  mockWhere: vi.fn(),
  mockGet: vi.fn(),
  mockLimit: vi.fn(),
}));

vi.mock("@/services/workEntryService", () => ({
  createWorkEntryIdempotent: mockCreate,
}));

vi.mock("@/services/firebaseAdmin", () => {
  const query = { where: mockWhere, limit: mockLimit, get: mockGet };
  mockWhere.mockReturnValue(query);
  mockLimit.mockReturnValue(query);
  return {
    adminDb: {
      collection: () => query,
    },
  };
});

import {
  builderIdForWebhookToken,
  createDraftFromInbound,
  normalizeInboundItem,
} from "../webhookService";

describe("webhookService.normalizeInboundItem", () => {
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

describe("webhookService.builderIdForWebhookToken (auth)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockWhere.mockReturnValue({
      where: mockWhere,
      limit: mockLimit,
      get: mockGet,
    });
    mockLimit.mockReturnValue({
      where: mockWhere,
      limit: mockLimit,
      get: mockGet,
    });
  });

  it("rejects tokens without the wh_ prefix without touching the db", async () => {
    expect(await builderIdForWebhookToken("bp_notawebhook")).toBeNull();
    expect(await builderIdForWebhookToken("")).toBeNull();
    expect(mockGet).not.toHaveBeenCalled();
  });

  it("looks up by hashed token and returns the builder id", async () => {
    const token = "wh_deadbeef";
    const hash = createHash("sha256").update(token).digest("hex");
    mockGet.mockResolvedValue({
      empty: false,
      docs: [{ id: "builder-9", data: () => ({ status: "active" }) }],
    });

    const uid = await builderIdForWebhookToken(token);
    expect(uid).toBe("builder-9");
    expect(mockWhere).toHaveBeenCalledWith("webhookTokenHash", "==", hash);
  });

  it("returns null when no builder matches", async () => {
    mockGet.mockResolvedValue({ empty: true, docs: [] });
    expect(await builderIdForWebhookToken("wh_nobody")).toBeNull();
  });

  it.each(["suspended", "deleted", "disabled"])(
    "rejects a matching token for a %s builder",
    async (status) => {
      mockGet.mockResolvedValue({
        empty: false,
        docs: [{ id: "builder-9", data: () => ({ status }) }],
      });
      expect(await builderIdForWebhookToken("wh_disabled")).toBeNull();
    },
  );
});

describe("webhookService.createDraftFromInbound (write-trust + idempotency)", () => {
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
