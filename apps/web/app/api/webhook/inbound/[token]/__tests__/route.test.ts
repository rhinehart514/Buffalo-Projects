// oxlint-disable anti-slop/no-module-mocking -- inbound tests isolate token and work-entry boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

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
vi.mock("@/utils/logger", () => ({ logger: { error: vi.fn() } }));

import { POST } from "../route";

const params = { params: Promise.resolve({ token: "wh_test-token" }) };

type InboundTestBody = {
  title?: string;
  url?: string;
  occurredAt?: string;
  sourceRef?: string;
};

function request(body: string): Request {
  return new Request("https://buffaloprojects.com/api/webhook/inbound/wh_test-token", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

function jsonRequest(body: InboundTestBody): Request {
  return request(JSON.stringify(body));
}

describe("POST /api/webhook/inbound/[token]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resolveToken.mockResolvedValue("builder-1");
    normalizeItem.mockReturnValue({
      title: "Shipped feature",
      sourceRef: "external-1",
      occurredAt: new Date("2026-08-25T12:00:00.000Z"),
      url: "https://example.com/proof",
    });
    createDraft.mockResolvedValue({ id: "entry-1", created: true });
  });

  it("rejects unknown webhook tokens before reading or writing the body", async () => {
    resolveToken.mockResolvedValueOnce(null);
    const response = await POST(jsonRequest({ title: "Sensitive work" }), params);
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
    expect(normalizeItem).not.toHaveBeenCalled();
    expect(createDraft).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON, invalid bodies, and unusable titles", async () => {
    expect((await POST(request("not-json"), params)).status).toBe(400);
    expect((await POST(request("null"), params)).status).toBe(400);

    normalizeItem.mockReturnValueOnce(null);
    const invalid = await POST(jsonRequest({ title: "" }), params);
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toEqual({ error: "A `title` is required." });
    expect(createDraft).not.toHaveBeenCalled();
  });

  it("creates a draft idempotently and distinguishes created from duplicate deliveries", async () => {
    const created = await POST(jsonRequest({ title: "Shipped feature", sourceRef: "external-1" }), params);
    expect(created.status).toBe(201);
    expect(created.headers.get("cache-control")).toBe("no-store");
    expect(await created.json()).toEqual({ ok: true, id: "entry-1", created: true });
    expect(createDraft).toHaveBeenCalledWith("builder-1", expect.objectContaining({ sourceRef: "external-1" }));

    createDraft.mockResolvedValueOnce({ id: "entry-1", created: false });
    const duplicate = await POST(jsonRequest({ title: "Shipped feature", sourceRef: "external-1" }), params);
    expect(duplicate.status).toBe(200);
    expect(await duplicate.json()).toEqual({ ok: true, id: "entry-1", created: false });
  });

  it("returns a safe error when draft persistence fails", async () => {
    createDraft.mockRejectedValueOnce(new Error("database internals"));
    const response = await POST(jsonRequest({ title: "Shipped feature" }), params);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Could not record item" });
  });
});
