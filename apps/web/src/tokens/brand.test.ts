import { describe, expect, it } from "vitest";
import { wcagContrast } from "culori";

import { BUFFALO_BRAND } from "./brand";
import { PUBLIC_EDITORIAL } from "./semantic/colors";

describe("Buffalo brand color", () => {
  it("keeps brand text and actions readable on the public field", () => {
    expect(
      wcagContrast(PUBLIC_EDITORIAL.ink, PUBLIC_EDITORIAL.canvas),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      wcagContrast(
        BUFFALO_BRAND.accent.foreground,
        BUFFALO_BRAND.accent.primary,
      ),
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
