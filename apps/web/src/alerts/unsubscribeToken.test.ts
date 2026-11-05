import { CONFIRM_TOKEN_MAX_AGE_SECONDS } from "@/alerts/confirmationLifetime";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createConfirmToken,
  createEmailSubscriberToken,
  createUnsubscribeToken,
  emailSubscriberId,
  verifyAlertsUnsubscribeToken,
  verifyConfirmToken,
  verifyEmailSubscriberToken,
} from "./unsubscribeToken";

const NOW = Date.parse("2026-10-19T12:00:00.000Z");

beforeEach(() => vi.stubEnv("UNSUBSCRIBE_SECRET", "test-secret"));
afterEach(() => vi.unstubAllEnvs());

describe("email subscriber ids", () => {
  it("are deterministic per address, case-insensitive, and hide the address", () => {
    const id = emailSubscriberId("Person@Example.com ");
    expect(id).toBe(emailSubscriberId("person@example.com"));
    expect(id).toMatch(/^es_[0-9a-f]{40}$/u);
    expect(id).not.toContain("example");
    expect(id).not.toBe(emailSubscriberId("other@example.com"));
  });
});

describe("email subscriber tokens", () => {
  it("round-trip and never pass as a Builder token", () => {
    const id = emailSubscriberId("a@example.com");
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

describe("confirmation tokens", () => {
  it("carry the subscriber, search, and issue time", () => {
    const token = createConfirmToken("es_abc", "search_1", NOW);
    expect(verifyConfirmToken(token, NOW + 60_000)).toEqual({
      valid: true,
      subscriberId: "es_abc",
      searchId: "search_1",
      issuedAtMs: NOW,
    });
  });

  it("expire after a week", () => {
    const token = createConfirmToken("es_abc", "search_1", NOW);
    const later = NOW + (CONFIRM_TOKEN_MAX_AGE_SECONDS + 1) * 1000;
    expect(verifyConfirmToken(token, later)).toEqual({
      valid: false,
      reason: "expired",
    });
  });

  it("reject a changed search, a subscriber token, and a missing secret", () => {
    const token = createConfirmToken("es_abc", "search_1", NOW);
    expect(
      verifyConfirmToken(token.replace("search_1", "search_2"), NOW),
    ).toEqual({ valid: false, reason: "invalid" });
    expect(
      verifyConfirmToken(createEmailSubscriberToken("es_abc"), NOW),
    ).toEqual({ valid: false, reason: "invalid" });
    vi.stubEnv("UNSUBSCRIBE_SECRET", "");
    expect(verifyConfirmToken(token, NOW)).toEqual({
      valid: false,
      reason: "invalid",
    });
    expect(() => createConfirmToken("es_abc", "search_1", NOW)).toThrow(
      "UNSUBSCRIBE_SECRET",
    );
  });
});
