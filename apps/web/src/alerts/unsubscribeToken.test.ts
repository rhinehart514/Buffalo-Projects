import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createEmailSubscriberToken,
  createUnsubscribeToken,
  verifyAlertsUnsubscribeToken,
  verifyEmailSubscriberToken,
} from "./unsubscribeToken";

beforeEach(() => vi.stubEnv("UNSUBSCRIBE_SECRET", "test-secret"));
afterEach(() => vi.unstubAllEnvs());

describe("email subscriber tokens", () => {
  it("round-trip and never pass as a Builder token", () => {
    const id = "es_abc123";
    const token = createEmailSubscriberToken(id);
    expect(verifyEmailSubscriberToken(token)).toBe(id);
    expect(verifyAlertsUnsubscribeToken(token)).toEqual({
      kind: "email",
      subscriberId: id,
    });
    // Same id, Builder purpose: the signatures differ.
    expect(verifyEmailSubscriberToken(createUnsubscribeToken(id))).toBeNull();
    expect(
      verifyAlertsUnsubscribeToken(createUnsubscribeToken("uid1")),
    ).toEqual({ kind: "builder", uid: "uid1" });
  });

  it("reject forgeries and a changed secret", () => {
    const token = createEmailSubscriberToken("es_abc");
    expect(verifyEmailSubscriberToken(token.replace("es_abc", "es_abd"))).toBe(
      null,
    );
    expect(verifyAlertsUnsubscribeToken("es_abc.forged")).toBeNull();
    vi.stubEnv("UNSUBSCRIBE_SECRET", "rotated");
    expect(verifyEmailSubscriberToken(token)).toBeNull();
  });
});
