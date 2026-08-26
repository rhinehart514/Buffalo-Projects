// oxlint-disable anti-slop/no-module-mocking -- webhook tests isolate signature, delivery, and queue boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifySignature, recordDelivery, enqueue, capture, webhookLog } = vi.hoisted(() => ({
  verifySignature: vi.fn(),
  recordDelivery: vi.fn(),
  enqueue: vi.fn(),
  capture: vi.fn(),
  webhookLog: vi.fn(),
}));

vi.mock("@/lib/webhookSignature", () => ({ verifyGitHubSignature: verifySignature }));
vi.mock("@/services/webhookDeliveryService", () => ({ recordDelivery }));
vi.mock("@/services/queue", () => ({ enqueue }));
vi.mock("@/services/observabilityService", () => ({ capture }));
vi.mock("@/services/systemLogger", () => ({ systemLogger: { webhook: webhookLog } }));
vi.mock("@/utils/logger", () => ({ logger: { error: vi.fn(), warn: vi.fn() } }));

import { POST } from "../route";

const headers = {
  "x-github-event": "push",
  "x-github-delivery": "delivery-1",
  "x-hub-signature-256": "sha256=valid",
};

function request(body = JSON.stringify({ ref: "refs/heads/main" }), overrides: Record<string, string> = {}): Request {
  return new Request("https://buffaloprojects.com/api/github/webhook", {
    method: "POST",
    headers: { ...headers, ...overrides },
    body,
  });
}

describe("POST /api/github/webhook", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("GITHUB_WEBHOOK_SECRET", "github-secret");
    verifySignature.mockReturnValue(true);
    recordDelivery.mockResolvedValue({ deliveryId: "github_delivery-1", created: true });
    enqueue.mockResolvedValue(undefined);
    capture.mockResolvedValue(undefined);
  });

  it("fails closed when unconfigured, missing headers, or signature verification fails", async () => {
    vi.stubEnv("GITHUB_WEBHOOK_SECRET", "");
    const unconfigured = await POST(request());
    expect(unconfigured.status).toBe(500);
    expect(unconfigured.headers.get("cache-control")).toBe("no-store");
    expect(await unconfigured.json()).toEqual({
      error: "Server misconfigured",
      code: "EVIDENCE_WEBHOOK_NOT_CONFIGURED",
    });

    vi.stubEnv("GITHUB_WEBHOOK_SECRET", "github-secret");
    const missingHeaders = await POST(
      request("{}", { "x-github-event": "", "x-github-delivery": "" }),
    );
    expect(missingHeaders.status).toBe(400);

    verifySignature.mockReturnValueOnce(false);
    const invalid = await POST(request());
    expect(invalid.status).toBe(401);
    expect(await invalid.json()).toEqual({
      error: "Bad signature",
      code: "EVIDENCE_WEBHOOK_BAD_SIG",
    });
    expect(recordDelivery).not.toHaveBeenCalled();
  });

  it("rejects invalid JSON only after authenticating the raw body", async () => {
    const response = await POST(request("not-json"));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Invalid JSON",
      code: "EVIDENCE_WEBHOOK_BAD_BODY",
    });
    expect(verifySignature).toHaveBeenCalledWith("not-json", "sha256=valid", "github-secret");
    expect(recordDelivery).not.toHaveBeenCalled();
  });

  it("acknowledges duplicate and ping deliveries without enqueueing work", async () => {
    recordDelivery.mockResolvedValueOnce({ deliveryId: "delivery-1", created: false });
    const duplicate = await POST(request());
    expect(duplicate.status).toBe(200);
    expect(await duplicate.json()).toEqual({ ok: true, duplicate: true });
    expect(enqueue).not.toHaveBeenCalled();

    recordDelivery.mockResolvedValueOnce({ deliveryId: "delivery-2", created: true });
    const ping = await POST(request("{}", { "x-github-event": "ping" }));
    expect(ping.status).toBe(200);
    expect(await ping.json()).toEqual({ ok: true, event: "ping" });
    expect(enqueue).not.toHaveBeenCalled();
  });

  it("records verified deliveries and enqueues normalization with a deterministic id", async () => {
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ ok: true, event: "push", queued: true });
    expect(recordDelivery).toHaveBeenCalledWith({
      provider: "github",
      providerEventId: "delivery-1",
      signatureValid: true,
      body: { ref: "refs/heads/main" },
    });
    expect(enqueue).toHaveBeenCalledWith(
      "evidence.normalize",
      expect.objectContaining({ provider: "github", deliveryId: "github_delivery-1" }),
      { id: "normalize_github_delivery-1" },
    );
    expect(capture).toHaveBeenCalledWith({
      event: "evidence.webhook.received",
      properties: { provider: "github", eventType: "push" },
    });
  });

  it("returns a safe failure when delivery persistence or enqueueing fails", async () => {
    recordDelivery.mockRejectedValueOnce(new Error("Firestore internals"));
    const persistence = await POST(request());
    expect(persistence.status).toBe(500);
    expect(await persistence.json()).toEqual({ error: "Webhook processing failed" });

    recordDelivery.mockResolvedValueOnce({ deliveryId: "delivery-3", created: true });
    enqueue.mockRejectedValueOnce(new Error("queue internals"));
    const queued = await POST(request());
    expect(queued.status).toBe(500);
    expect(await queued.json()).toEqual({ error: "Webhook processing failed" });
  });
});
