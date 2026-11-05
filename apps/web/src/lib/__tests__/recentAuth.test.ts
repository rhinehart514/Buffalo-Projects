import { describe, expect, it } from "vitest";

import { hasRecentAuth } from "@/lib/http/recentAuth";

describe("hasRecentAuth", () => {
  const now = Date.UTC(2026, 9, 14, 12, 0, 0);
  const nowSec = Math.floor(now / 1000);

  it("accepts a sign-in within five minutes", () => {
    expect(hasRecentAuth({ authTime: nowSec - 30 }, now)).toBe(true);
    expect(hasRecentAuth({ authTime: nowSec - 300 }, now)).toBe(true);
  });

  it("rejects stale or missing auth times", () => {
    expect(hasRecentAuth({ authTime: nowSec - 301 }, now)).toBe(false);
    expect(hasRecentAuth({}, now)).toBe(false);
    expect(hasRecentAuth({ authTime: Number.NaN }, now)).toBe(false);
  });
});
