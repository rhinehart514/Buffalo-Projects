// oxlint-disable anti-slop/no-module-mocking -- webhook tests isolate signature and notification persistence boundaries.
import { createHmac } from "node:crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

const { getDelivery, updateStatus, recordBounce } = vi.hoisted(() => ({
  getDelivery: vi.fn(),
  updateStatus: vi.fn(),
  recordBounce: vi.fn(),
}));

vi.mock("@/services/outboundNotificationService", () => ({
  getDeliveryByProviderId: getDelivery,
  updateDeliveryStatus: updateStatus,
  recordBounce,
}));
vi.mock("@/utils/logger", () => ({ logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn() } }));

import { POST } from "../route";

const delivery = {
  id: "delivery-1",
  data: { to: "person@example.com" },
};

type ResendEventData = {
  email_id?: string;
  to?: string[];
  from?: string;
  bounce?: { bounce_type?: "hard" | "soft"; message?: string };
};

const secret = "whsec_" + Buffer.from("resend-secret").toString("base64");

function request(body: string, timestamp = Math.floor(Date.now() / 1000)): Request {
  const id = "msg-1";
  const signed = `${id}.${timestamp}.${body}`;
  const signature = createHmac("sha256", Buffer.from("resend-secret"))
    .update(signed)
    .digest("base64");
  return new Request("https://buffaloprojects.com/api/webhook/resend/events", {
    method: "POST",
    headers: {
      "svix-id": id,
      "svix-timestamp": String(timestamp),
      "svix-signature": `v1,${signature}`,
    },
    body,
  });
}

function event(type: string, data: ResendEventData = { email_id: "email-1" }) {
  return { type, data };
}

function eventRequest(type: string, data?: ResendEventData): Request {
  return request(JSON.stringify(event(type, data)));
}

describe("POST /api/webhook/resend/events", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("RESEND_WEBHOOK_SECRET", secret);
    getDelivery.mockResolvedValue(delivery);
    updateStatus.mockResolvedValue(undefined);
    recordBounce.mockResolvedValue(undefined);
  });

  it("fails closed when unconfigured or signatures do not verify", async () => {
    vi.stubEnv("RESEND_WEBHOOK_SECRET", "");
    const unconfigured = await POST(eventRequest("email.delivered"));
    expect(unconfigured.status).toBe(500);
    expect(await unconfigured.json()).toEqual({ error: "Not configured", code: "WEBHOOK_NOT_CONFIGURED" });

    vi.stubEnv("RESEND_WEBHOOK_SECRET", secret);
    const invalidRequest = request(JSON.stringify(event("email.delivered")));
    invalidRequest.headers.set("svix-signature", "v1,invalid");
    const invalid = await POST(invalidRequest);
    expect(invalid.status).toBe(401);
    expect(await invalid.json()).toEqual({ error: "Invalid signature", code: "WEBHOOK_BAD_SIG" });
    expect(getDelivery).not.toHaveBeenCalled();
  });

  it("rejects stale signatures and malformed payloads", async () => {
    const stale = await POST(
      request(JSON.stringify(event("email.opened")), Math.floor(Date.now() / 1000) - 301),
    );
    expect(stale.status).toBe(401);

    const invalidJson = await POST(request("not-json"));
    expect(invalidJson.status).toBe(400);
    expect(await invalidJson.json()).toEqual({ error: "Invalid JSON", code: "WEBHOOK_BAD_BODY" });
    const nullBody = await POST(request("null"));
    expect(nullBody.status).toBe(400);
  });

  it("accepts a valid versioned Svix signature", async () => {
    const response = await POST(eventRequest("email.opened"));
    expect(response.status).toBe(200);
  });

  it("ignores events with no delivery record or email id without leaking recipient data", async () => {
    const noId = await POST(eventRequest("email.opened", {}));
    expect(noId.status).toBe(200);
    expect(await noId.json()).toEqual({ ok: true, ignored: "no_email_id" });

    getDelivery.mockResolvedValueOnce(null);
    const missing = await POST(eventRequest("email.opened"));
    expect(missing.status).toBe(200);
    const missingBody = await missing.json();
    expect(missingBody).toEqual({ ok: true, ignored: "no_delivery_record" });
    expect(JSON.stringify(missingBody)).not.toContain("person@example.com");
  });

  it("updates delivered status and acknowledges engagement events", async () => {
    const delivered = await POST(eventRequest("email.delivered"));
    expect(delivered.status).toBe(200);
    expect(delivered.headers.get("cache-control")).toBe("no-store");
    expect(await delivered.json()).toEqual({ ok: true, type: "email.delivered" });
    expect(updateStatus).toHaveBeenCalledWith("delivery-1", expect.objectContaining({ status: "delivered" }));

    const opened = await POST(eventRequest("email.opened"));
    expect(opened.status).toBe(200);
    expect(await opened.json()).toEqual({ ok: true, type: "email.opened" });
  });

  it("records hard/soft bounces and complaints with safe recipient handling", async () => {
    const bounced = await POST(
      eventRequest("email.bounced", { email_id: "email-1", to: ["bounce@example.com"], bounce: { bounce_type: "hard", message: "Mailbox gone" }}),
    );
    expect(bounced.status).toBe(200);
    expect(updateStatus).toHaveBeenCalledWith("delivery-1", expect.objectContaining({ status: "bounced", lastError: "Mailbox gone" }));
    expect(recordBounce).toHaveBeenCalledWith(expect.objectContaining({ address: "bounce@example.com", bounceType: "hard", providerMessageId: "email-1" }));

    const complained = await POST(eventRequest("email.complained", { email_id: "email-1" }));
    expect(complained.status).toBe(200);
    expect(recordBounce).toHaveBeenCalledWith(expect.objectContaining({ bounceType: "complaint", address: "person@example.com" }));
  });

  it("returns a safe provider error when delivery persistence fails", async () => {
    getDelivery.mockRejectedValueOnce(new Error("database internals"));
    const response = await POST(eventRequest("email.delivered"));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Webhook processing failed" });
  });
});
