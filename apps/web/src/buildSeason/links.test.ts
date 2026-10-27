import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildSeasonEmailKey,
  createBuildSeasonUnsubscribeToken,
  verifyBuildSeasonUnsubscribeToken,
} from "./links";

beforeEach(() => vi.stubEnv("UNSUBSCRIBE_SECRET", "test-secret"));
afterEach(() => vi.unstubAllEnvs());

describe("Build Season links", () => {
  it("gives one address one opaque key, whatever its case", () => {
    const key = buildSeasonEmailKey("Maya@Example.com");
    expect(key).toMatch(/^bs_[a-f0-9]{40}$/u);
    expect(buildSeasonEmailKey("maya@example.com")).toBe(key);
    expect(key).not.toContain("maya");
  });

  it("round-trips an unsubscribe token and rejects a forged one", () => {
    const key = buildSeasonEmailKey("maya@example.com") ?? "";
    const token = createBuildSeasonUnsubscribeToken(key);
    expect(verifyBuildSeasonUnsubscribeToken(token)).toBe(key);
    expect(verifyBuildSeasonUnsubscribeToken(`${key}.forged`)).toBeNull();
    expect(verifyBuildSeasonUnsubscribeToken("junk")).toBeNull();
  });

  it("stops verifying when the secret rotates or is missing", () => {
    const token = createBuildSeasonUnsubscribeToken(
      buildSeasonEmailKey("maya@example.com") ?? "",
    );
    vi.stubEnv("UNSUBSCRIBE_SECRET", "rotated");
    expect(verifyBuildSeasonUnsubscribeToken(token)).toBeNull();
    vi.stubEnv("UNSUBSCRIBE_SECRET", "");
    expect(buildSeasonEmailKey("maya@example.com")).toBeNull();
  });
});
