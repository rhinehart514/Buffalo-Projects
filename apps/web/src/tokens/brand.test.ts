import { describe, expect, it } from "vitest";
import { wcagContrast } from "culori";

import { BUFFALO_BRAND } from "./brand";
import { PUBLIC_EDITORIAL } from "./semantic/colors";
import { GENERATED_RAMPS } from "./generated/colors";

describe("Buffalo brand color", () => {
  it("keeps clear Buffalo blue as the shared interaction accent", () => {
    expect(BUFFALO_BRAND.accent.primary.toLowerCase()).toBe(
      GENERATED_RAMPS.blue[500],
    );
    expect(BUFFALO_BRAND.surface.primary.toLowerCase()).toBe(
      GENERATED_RAMPS.brandSurface.primary,
    );
  });

  it("keeps brand text and actions readable on the public field", () => {
    expect(PUBLIC_EDITORIAL.canvas).toBe("#faf9f6");
    expect(PUBLIC_EDITORIAL.accent).toBe("#51abf6");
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
