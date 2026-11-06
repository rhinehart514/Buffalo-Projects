import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  generateCohortInterestRemovalToken,
  verifyCohortInterestRemovalToken,
} from "../interestToken";

describe("cohort interest removal token", () => {
  beforeEach(() => {
    vi.stubEnv("COHORT_INTEREST_SECRET", "test-interest-secret");
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-31T12:00:00Z"));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("round-trips an opaque interest id without email PII", () => {
    const token = generateCohortInterestRemovalToken("ci_abc123");

    expect(token).not.toContain("@");
    expect(verifyCohortInterestRemovalToken(token)).toEqual({
      valid: true,
      interestId: "ci_abc123",
    });
  });

  it("rejects a modified signature", () => {
    const token = generateCohortInterestRemovalToken("ci_abc123");
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const parts = decoded.split(":");
    const signature = parts.at(-1) ?? "";
    parts[parts.length - 1] =
      `${signature[0] === "x" ? "y" : "x"}${signature.slice(1)}`;
    const tampered = Buffer.from(parts.join(":"), "utf8").toString("base64url");

    expect(verifyCohortInterestRemovalToken(tampered)).toEqual({
      valid: false,
      error: "invalid_signature",
    });
  });

  it("expires after one year", () => {
    const token = generateCohortInterestRemovalToken("ci_abc123");
    vi.setSystemTime(new Date("2027-08-01T12:00:00Z"));

    expect(verifyCohortInterestRemovalToken(token)).toEqual({
      valid: false,
      error: "expired",
    });
  });
});
