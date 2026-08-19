import { describe, expect, it } from "vitest";

import { BUFFALO_ACCENT, BUFFALO_BLUE, BUFFALO_BRAND } from "./brand";

describe("Buffalo brand color", () => {
  it("keeps the canonical clear blue as the shared interaction accent", () => {
    expect(BUFFALO_BRAND.accent.primary).toBe("#2196F3");
    expect(BUFFALO_ACCENT).toBe("#2196F3");
    expect(BUFFALO_BLUE).toBe("#2196F3");
  });
});
