import { describe, expect, it } from "vitest";
import { wcagContrast } from "culori";

import { BUFFALO_ACCENT, BUFFALO_BLUE, BUFFALO_BRAND } from "./brand";
import { PUBLIC_EDITORIAL } from "./semantic";

describe("Buffalo brand color", () => {
  it("keeps clear Buffalo blue as the shared interaction accent", () => {
    expect(BUFFALO_BRAND.accent.primary).toBe("#51ABF6");
    expect(BUFFALO_BRAND.accent.foreground).toBe("#202624");
    expect(BUFFALO_ACCENT).toBe("#51ABF6");
    expect(BUFFALO_BLUE).toBe("#51ABF6");
  });

  it("keeps brand text and actions readable on the public field", () => {
    expect(PUBLIC_EDITORIAL.canvas).toBe("#faf9f6");
    expect(PUBLIC_EDITORIAL.accent).toBe("#51abf6");
    expect(
      wcagContrast(PUBLIC_EDITORIAL.ink, PUBLIC_EDITORIAL.canvas),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      wcagContrast(BUFFALO_BRAND.accent.foreground, BUFFALO_ACCENT),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      wcagContrast(BUFFALO_BRAND.accent.dark, PUBLIC_EDITORIAL.canvas),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      wcagContrast(PUBLIC_EDITORIAL.muted, PUBLIC_EDITORIAL.canvas),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      wcagContrast(PUBLIC_EDITORIAL.status.success, PUBLIC_EDITORIAL.canvas),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      wcagContrast(PUBLIC_EDITORIAL.status.warning, PUBLIC_EDITORIAL.canvas),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      wcagContrast(PUBLIC_EDITORIAL.status.danger, PUBLIC_EDITORIAL.canvas),
    ).toBeGreaterThanOrEqual(4.5);
  });
});
