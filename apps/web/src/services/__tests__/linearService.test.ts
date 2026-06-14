import { createHmac } from "crypto";

import { describe, expect, it } from "vitest";

import {
  normalizeLinearWebhook,
  verifyLinearSignature,
  type LinearWebhookPayload,
} from "@/services/linearService";

// verifyLinearSignature + normalizeLinearWebhook are pure — no Firestore, no
// OAuth, no fetch. These pin the boundary contract: verify the signature, and
// only a real completion becomes a record entry.

const SECRET = "test_webhook_secret_deadbeef";

function sign(body: string, secret = SECRET): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

describe("verifyLinearSignature", () => {
  it("accepts a correctly-signed body", () => {
    const body = JSON.stringify({ hello: "world" });
    expect(verifyLinearSignature(body, sign(body), SECRET)).toBe(true);
  });

  it("rejects a tampered body", () => {
    const body = JSON.stringify({ hello: "world" });
    const sig = sign(body);
    expect(verifyLinearSignature(body + "x", sig, SECRET)).toBe(false);
  });

  it("rejects the wrong secret", () => {
    const body = JSON.stringify({ hello: "world" });
    expect(verifyLinearSignature(body, sign(body), "other_secret")).toBe(false);
  });

  it("rejects a missing or malformed signature", () => {
    const body = "{}";
    expect(verifyLinearSignature(body, null, SECRET)).toBe(false);
    expect(verifyLinearSignature(body, "not-hex-zz", SECRET)).toBe(false);
  });
});

describe("normalizeLinearWebhook", () => {
  function completed(extra: Partial<LinearWebhookPayload["data"]> = {}) {
    return {
      action: "update",
      type: "Issue",
      createdAt: "2026-06-13T12:00:00Z",
      webhookId: "wh_1",
      data: {
        id: "issue_abc",
        title: "Wire up the calendar poll",
        url: "https://linear.app/acme/issue/ACM-12",
        state: { name: "Done", type: "completed" },
        completedAt: "2026-06-13T12:00:00Z",
        ...extra,
      },
    } satisfies LinearWebhookPayload;
  }

  it("normalizes a completed issue into a kept entry", () => {
    const r = normalizeLinearWebhook(completed());
    expect(r).not.toBeNull();
    expect(r?.sourceRef).toBe("linear:issue:issue_abc");
    expect(r?.title).toBe("Wire up the calendar poll");
    expect(r?.url).toBe("https://linear.app/acme/issue/ACM-12");
    expect(r?.occurredAt instanceof Date).toBe(true);
  });

  it("keeps a completedAt issue even without a completed state type", () => {
    const r = normalizeLinearWebhook(
      completed({ state: { name: "Closed", type: "canceled" } }),
    );
    expect(r).not.toBeNull();
  });

  it("drops a non-completed issue (backlog/started)", () => {
    const r = normalizeLinearWebhook({
      action: "update",
      type: "Issue",
      webhookId: "wh_1",
      data: {
        id: "issue_x",
        title: "Still in progress",
        state: { name: "In Progress", type: "started" },
      },
    });
    expect(r).toBeNull();
  });

  it("drops non-Issue payloads and payloads without a data id", () => {
    expect(
      normalizeLinearWebhook({ type: "Comment", webhookId: "w" }),
    ).toBeNull();
    expect(
      normalizeLinearWebhook({
        type: "Issue",
        webhookId: "w",
        data: { title: "no id" },
      }),
    ).toBeNull();
  });

  it("carries the Linear project name for matching", () => {
    const r = normalizeLinearWebhook(
      completed({ project: { id: "p1", name: "Buffalo Projects" } }),
    );
    expect(r?.linearProjectName).toBe("Buffalo Projects");
  });

  it("falls back to a sane title when none is present", () => {
    const r = normalizeLinearWebhook(completed({ title: undefined }));
    expect(r?.title).toBe("Completed a Linear issue");
  });
});
