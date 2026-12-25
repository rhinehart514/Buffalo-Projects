import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  generateCohortInterestToken,
  verifyCohortInterestToken,
} from "../interestToken";

describe("cohort interest confirmation token", () => {
  beforeEach(() => {
    vi.stubEnv("COHORT_INTEREST_SECRET", "test-interest-secret");
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-25T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("round-trips an opaque interest id", () => {
    const token = generateCohortInterestToken("ci_abc123", "confirm");

    expect(token).not.toContain("ci_abc123");
    expect(verifyCohortInterestToken(token, "confirm")).toEqual({
      valid: true,
      interestId: "ci_abc123",
    });
  });

  it("rejects tampering and links older than 48 hours", () => {
    const token = generateCohortInterestToken("ci_abc123", "confirm");
    expect(
      verifyCohortInterestToken(`${token}tampered`, "confirm"),
    ).toMatchObject({ valid: false });

    vi.setSystemTime(new Date("2026-08-28T12:00:01Z"));
    expect(verifyCohortInterestToken(token, "confirm")).toEqual({
      valid: false,
      error: "expired",
    });
  });

  it.each(["", "ci:contains-a-separator"])(
    "rejects unsafe interest ids: %s",
    (interestId) => {
      expect(() => generateCohortInterestToken(interestId, "confirm")).toThrow(
        "valid cohort interest id",
      );
    },
  );

  it("rejects malformed payloads, wrong actions, extra fields, and missing secrets", () => {
    const token = generateCohortInterestToken("ci_abc123", "confirm");
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const [, , issuedAt, signature] = decoded.split(":");

    expect(verifyCohortInterestToken("%%%", "confirm")).toEqual({
      valid: false,
      error: "invalid_format",
    });
    expect(
      verifyCohortInterestToken(
        Buffer.from(`ci_abc123:wrong:${issuedAt}:${signature}`).toString(
          "base64url",
        ),
        "confirm",
      ),
    ).toEqual({ valid: false, error: "invalid_format" });
    expect(
      verifyCohortInterestToken(
        Buffer.from(`${decoded}:extra`).toString("base64url"),
        "confirm",
      ),
    ).toEqual({ valid: false, error: "invalid_format" });

    vi.stubEnv("COHORT_INTEREST_SECRET", "");
    vi.stubEnv("UNSUBSCRIBE_SECRET", "");
    vi.stubEnv("SESSION_SECRET", "");
    expect(verifyCohortInterestToken(token, "confirm")).toEqual({
      valid: false,
      error: "invalid_signature",
    });
    expect(() => generateCohortInterestToken("ci_abc123", "confirm")).toThrow(
      "signing secret",
    );
  });

  it("uses fallback secrets and rejects future-dated or badly shaped signatures", () => {
    vi.stubEnv("COHORT_INTEREST_SECRET", "");
    vi.stubEnv("UNSUBSCRIBE_SECRET", "fallback-secret");
    const token = generateCohortInterestToken("ci_abc123", "confirm");
    expect(verifyCohortInterestToken(token, "confirm")).toEqual({
      valid: true,
      interestId: "ci_abc123",
    });

    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const [, , issuedAt, signature] = decoded.split(":");
    const future = `${"ci_abc123"}:confirm:${Number(issuedAt) + 301}:${signature}`;
    expect(
      verifyCohortInterestToken(
        Buffer.from(future).toString("base64url"),
        "confirm",
      ),
    ).toEqual({ valid: false, error: "expired" });
    expect(
      verifyCohortInterestToken(
        Buffer.from(`ci_abc123:confirm:${issuedAt}:short`).toString(
          "base64url",
        ),
        "confirm",
      ),
    ).toEqual({ valid: false, error: "invalid_signature" });
  });

  it("accepts the exact age boundary and rejects one second beyond it", () => {
    const token = generateCohortInterestToken("ci_abc123", "confirm");

    vi.setSystemTime(new Date("2026-08-27T12:00:00Z"));
    expect(verifyCohortInterestToken(token, "confirm")).toEqual({
      valid: true,
      interestId: "ci_abc123",
    });

    vi.setSystemTime(new Date("2026-08-27T12:00:01Z"));
    expect(verifyCohortInterestToken(token, "confirm")).toEqual({
      valid: false,
      error: "expired",
    });
  });
});
