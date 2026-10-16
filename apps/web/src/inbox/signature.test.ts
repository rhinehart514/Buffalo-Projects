import { describe, expect, it } from "vitest";

import { signPayload, verifySignature } from "./signature";

const SECRET = `whsec_${Buffer.from("inbox-test-secret-key").toString("base64")}`;
const NOW = new Date("2026-10-16T12:00:00Z");
const TIMESTAMP = String(Math.floor(NOW.getTime() / 1000));
const BODY = JSON.stringify({
  type: "email.received",
  data: { email_id: "e1" },
});

function headers(signature: string | null, timestamp = TIMESTAMP) {
  return { id: "msg_1", timestamp, signature };
}

describe("Resend (Svix) webhook signatures", () => {
  it("accepts a valid v1 signature, also among several", () => {
    const valid = `v1,${signPayload(SECRET, "msg_1", TIMESTAMP, BODY)}`;
    expect(verifySignature(SECRET, headers(valid), BODY, NOW)).toEqual({
      ok: true,
    });
    expect(
      verifySignature(SECRET, headers(`v1,bm90LWl0 ${valid}`), BODY, NOW),
    ).toEqual({ ok: true });
  });

  it("rejects a tampered body, a wrong secret, and a wrong version", () => {
    const valid = signPayload(SECRET, "msg_1", TIMESTAMP, BODY);
    expect(
      verifySignature(SECRET, headers(`v1,${valid}`), `${BODY} `, NOW),
    ).toEqual({ ok: false, reason: "mismatch" });
    const other = `whsec_${Buffer.from("another-secret").toString("base64")}`;
    expect(verifySignature(other, headers(`v1,${valid}`), BODY, NOW)).toEqual({
      ok: false,
      reason: "mismatch",
    });
    expect(verifySignature(SECRET, headers(`v2,${valid}`), BODY, NOW)).toEqual({
      ok: false,
      reason: "mismatch",
    });
  });

  it("rejects missing headers and stale or malformed timestamps", () => {
    expect(verifySignature(SECRET, headers(null), BODY, NOW)).toEqual({
      ok: false,
      reason: "missing-headers",
    });
    const old = String(Number(TIMESTAMP) - 6 * 60);
    const signed = `v1,${signPayload(SECRET, "msg_1", old, BODY)}`;
    expect(verifySignature(SECRET, headers(signed, old), BODY, NOW)).toEqual({
      ok: false,
      reason: "stale-timestamp",
    });
    expect(verifySignature(SECRET, headers(signed, "12e3"), BODY, NOW)).toEqual(
      { ok: false, reason: "stale-timestamp" },
    );
  });

  it("rejects an empty secret", () => {
    expect(verifySignature("whsec_", headers("v1,x"), BODY, NOW)).toEqual({
      ok: false,
      reason: "bad-secret",
    });
  });
});
