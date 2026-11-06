import { describe, expect, it } from "vitest";

import { createConfiguredProcessSalt } from "../configuredProcessSalt";

describe("configured process salt", () => {
  it("uses the current trimmed configuration without replacing a retained fallback", () => {
    const salt = createConfiguredProcessSalt("TEST_SALT");
    const fallback = salt({});
    expect(salt({ TEST_SALT: " configured " })).toBe("configured");
    expect(salt({ TEST_SALT: "  " })).toBe(fallback);
    expect(salt({})).toBe(fallback);
  });
  it("keeps independent unconfigured consumers isolated", () => {
    const first = createConfiguredProcessSalt("FIRST_SALT")({});
    const second = createConfiguredProcessSalt("SECOND_SALT")({});
    expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/u);
    expect(second).not.toBe(first);
  });
});
