import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  generateCohortInterestToken,
  verifyCohortInterestToken,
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
    const token = generateCohortInterestToken("ci_abc123", "remove");

    expect(token).not.toContain("@");
    expect(verifyCohortInterestToken(token, "remove")).toEqual({
      valid: true,
      interestId: "ci_abc123",
    });
  });

  it("rejects a modified signature", () => {
    const token = generateCohortInterestToken("ci_abc123", "remove");
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const parts = decoded.split(":");
    const signature = parts.at(-1) ?? "";
    parts[parts.length - 1] =
      `${signature[0] === "x" ? "y" : "x"}${signature.slice(1)}`;
    const tampered = Buffer.from(parts.join(":"), "utf8").toString("base64url");

    expect(verifyCohortInterestToken(tampered, "remove")).toEqual({
      valid: false,
      error: "invalid_signature",
    });
  });

  it("expires after one year", () => {
    const token = generateCohortInterestToken("ci_abc123", "remove");
    vi.setSystemTime(new Date("2027-08-01T12:00:00Z"));

    expect(verifyCohortInterestToken(token, "remove")).toEqual({
      valid: false,
      error: "expired",
    });
  });
});
