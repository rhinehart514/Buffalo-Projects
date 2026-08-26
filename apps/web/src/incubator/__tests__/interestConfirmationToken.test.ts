import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  generateCohortInterestConfirmationToken,
  verifyCohortInterestConfirmationToken,
} from "../interestConfirmationToken";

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
    const token = generateCohortInterestConfirmationToken("ci_abc123");

    expect(token).not.toContain("ci_abc123");
    expect(verifyCohortInterestConfirmationToken(token)).toEqual({
      valid: true,
      interestId: "ci_abc123",
    });
  });

  it("rejects tampering and links older than 48 hours", () => {
    const token = generateCohortInterestConfirmationToken("ci_abc123");
    expect(
      verifyCohortInterestConfirmationToken(`${token}tampered`),
    ).toMatchObject({ valid: false });

    vi.setSystemTime(new Date("2026-08-28T12:00:01Z"));
    expect(verifyCohortInterestConfirmationToken(token)).toEqual({
      valid: false,
      error: "expired",
    });
  });

  it.each(["", "ci:contains-a-separator"]) (
    "rejects unsafe interest ids: %s",
    (interestId) => {
      expect(() => generateCohortInterestConfirmationToken(interestId)).toThrow(
        "valid cohort interest id",
      );
    },
  );

  it("rejects malformed payloads, wrong actions, extra fields, and missing secrets", () => {
    const token = generateCohortInterestConfirmationToken("ci_abc123");
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const [, , issuedAt, signature] = decoded.split(":");

    expect(verifyCohortInterestConfirmationToken("%%%")) .toEqual({
      valid: false,
      error: "invalid_format",
    });
    expect(
      verifyCohortInterestConfirmationToken(
        Buffer.from(`ci_abc123:wrong:${issuedAt}:${signature}`).toString(
          "base64url",
        ),
      ),
    ).toEqual({ valid: false, error: "invalid_format" });
    expect(
      verifyCohortInterestConfirmationToken(
        Buffer.from(`${decoded}:extra`).toString("base64url"),
      ),
    ).toEqual({ valid: false, error: "invalid_format" });

    vi.stubEnv("COHORT_INTEREST_SECRET", "");
    vi.stubEnv("UNSUBSCRIBE_SECRET", "");
    vi.stubEnv("SESSION_SECRET", "");
    expect(verifyCohortInterestConfirmationToken(token)).toEqual({
      valid: false,
      error: "invalid_signature",
    });
    expect(() => generateCohortInterestConfirmationToken("ci_abc123")).toThrow(
      "signing secret",
    );
  });

  it("uses fallback secrets and rejects future-dated or badly shaped signatures", () => {
    vi.stubEnv("COHORT_INTEREST_SECRET", "");
    vi.stubEnv("UNSUBSCRIBE_SECRET", "fallback-secret");
    const token = generateCohortInterestConfirmationToken("ci_abc123");
    expect(verifyCohortInterestConfirmationToken(token)).toEqual({
      valid: true,
      interestId: "ci_abc123",
    });

    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const [, , issuedAt, signature] = decoded.split(":");
    const future = `${"ci_abc123"}:confirm:${Number(issuedAt) + 301}:${signature}`;
    expect(
      verifyCohortInterestConfirmationToken(
        Buffer.from(future).toString("base64url"),
      ),
    ).toEqual({ valid: false, error: "expired" });
    expect(
      verifyCohortInterestConfirmationToken(
        Buffer.from(`ci_abc123:confirm:${issuedAt}:short`).toString(
          "base64url",
        ),
      ),
    ).toEqual({ valid: false, error: "invalid_signature" });
  });

  it("accepts the exact age boundary and rejects one second beyond it", () => {
    const token = generateCohortInterestConfirmationToken("ci_abc123");

    vi.setSystemTime(new Date("2026-08-27T12:00:00Z"));
    expect(verifyCohortInterestConfirmationToken(token)).toEqual({
      valid: true,
      interestId: "ci_abc123",
    });

    vi.setSystemTime(new Date("2026-08-27T12:00:01Z"));
    expect(verifyCohortInterestConfirmationToken(token)).toEqual({
      valid: false,
      error: "expired",
    });
  });
});
