import { createHash } from "crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockWhere, mockGet, mockLimit } = vi.hoisted(() => ({
  mockWhere: vi.fn(),
  mockGet: vi.fn(),
  mockLimit: vi.fn(),
}));
vi.mock("@/services/firebaseAdmin", () => {
  const query = { where: mockWhere, limit: mockLimit, get: mockGet };
  mockWhere.mockReturnValue(query);
  mockLimit.mockReturnValue(query);
  return { adminDb: { collection: () => query } };
});
import { builderIdForWebhookToken } from "../webhookTokens";

describe("builderIdForWebhookToken (auth)", () => {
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
