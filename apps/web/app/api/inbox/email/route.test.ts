import { afterEach, describe, expect, it } from "vitest";

import { POST } from "./route";

const saved = process.env["RESEND_INBOUND_WEBHOOK_SECRET"];

afterEach(() => {
  if (saved === undefined) {
    delete process.env["RESEND_INBOUND_WEBHOOK_SECRET"];
  } else {
    process.env["RESEND_INBOUND_WEBHOOK_SECRET"] = saved;
  }
});

function webhook(): Request {
  return new Request("https://buffaloprojects.com/api/inbox/email", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ type: "email.received", data: { email_id: "e1" } }),
  });
}

describe("POST /api/inbox/email", () => {
  it("refuses every message while the webhook secret is unset", async () => {
    delete process.env["RESEND_INBOUND_WEBHOOK_SECRET"];
    const response = await POST(webhook());
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("rejects an unsigned request when the secret is set", async () => {
    process.env["RESEND_INBOUND_WEBHOOK_SECRET"] =
      `whsec_${Buffer.from("route-secret").toString("base64")}`;
    const response = await POST(webhook());
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "Invalid signature",
    });
  });
});
