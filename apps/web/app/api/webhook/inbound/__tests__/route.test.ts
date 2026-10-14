// oxlint-disable anti-slop/no-module-mocking -- inbound tests isolate token and work-entry boundaries.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { resolveToken, normalizeItem, createDraft } = vi.hoisted(() => ({
  resolveToken: vi.fn(),
  normalizeItem: vi.fn(),
  createDraft: vi.fn(),
}));

vi.mock("@/services/webhookService", () => ({
  builderIdForWebhookToken: resolveToken,
  normalizeInboundItem: normalizeItem,
  createDraftFromInbound: createDraft,
}));
vi.mock("@/utils/logger", () => ({
  logger: { error: vi.fn(), warn: vi.fn() },
}));

import { POST } from "../route";

function request(headers: Record<string, string> = {}): Request {
  return new Request("https://buffaloprojects.com/api/webhook/inbound", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({ title: "Shipped feature" }),
  });
}

describe("POST /api/webhook/inbound (Authorization header)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    resolveToken.mockResolvedValue("builder-1");
    normalizeItem.mockReturnValue({
      title: "Shipped feature",
      sourceRef: "external-1",
      occurredAt: new Date("2026-08-25T12:00:00.000Z"),
    });
    createDraft.mockResolvedValue({ id: "entry-1", created: true });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("accepts the token as a bearer credential", async () => {
    const response = await POST(
      request({ Authorization: "Bearer wh_header-token" }),
    );

    expect(response.status).toBe(201);
    expect(resolveToken).toHaveBeenCalledWith("wh_header-token");
    expect(createDraft).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({ title: "Shipped feature" }),
    );
  });

  it("refuses a missing or non-bearer credential without a lookup", async () => {
    expect((await POST(request())).status).toBe(401);
    expect(
      (await POST(request({ Authorization: "Basic d2g6dG9rZW4=" }))).status,
    ).toBe(401);
    expect(resolveToken).not.toHaveBeenCalled();
  });

  it("refuses an unknown bearer token", async () => {
    resolveToken.mockResolvedValueOnce(null);
    const response = await POST(request({ Authorization: "Bearer wh_wrong" }));
    expect(response.status).toBe(401);
    expect(createDraft).not.toHaveBeenCalled();
  });
});
