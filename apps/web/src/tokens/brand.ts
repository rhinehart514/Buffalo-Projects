import { GENERATED_RAMPS } from "./generated/colors";
import { GENERATED_SCALES } from "./generated/scales";

/**
 * Buffalo Projects Brand Tokens
 *
 * Official Buffalo Projects brand tokens.
 * Primary accent: clear Buffalo blue, used for focus, selection, links,
 * and primary actions.
 * Aesthetic: calm evidence workspace with restrained technical layers.
 *
 * @example
 * import { BUFFALO_BRAND } from '@/tokens/brand';
 *
 * <button style={{ backgroundColor: BUFFALO_BRAND.accent.primary }}>
 *   Buffalo Projects CTA
 * </button>
 */

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS BRAND COLORS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const BUFFALO_BRAND = {
  /**
   * Primary Accent - clear Buffalo blue.
   * Used for focus, selection, links, and primary action.
   */
  accent: {
    primary: GENERATED_RAMPS.blue[500].toUpperCase(),
    foreground: GENERATED_RAMPS.editorial.accentInk.toUpperCase(),
    hover: GENERATED_RAMPS.blue[300].toUpperCase(),
    active: GENERATED_RAMPS.blue[600].toUpperCase(),
    light: GENERATED_RAMPS.blue[50].toUpperCase(),
    dark: GENERATED_RAMPS.blue[900].toUpperCase(),
    subtle: GENERATED_SCALES.brandAccentOverlay.subtle,
    glow: GENERATED_SCALES.brandAccentOverlay.glow,
  },

  /**
   * Surface system for dense project and evidence workspaces.
   */
  surface: {
    primary: GENERATED_RAMPS.brandSurface.primary.toUpperCase(),
    secondary: GENERATED_RAMPS.brandSurface.secondary.toUpperCase(),
    elevated: GENERATED_RAMPS.brandSurface.elevated.toUpperCase(),
    hover: GENERATED_RAMPS.brandSurface.hover.toUpperCase(),
  },

  /**
   * Text Colors
   * Text hierarchy.
   */
  text: {
    primary: GENERATED_RAMPS.brandText.primary.toUpperCase(),
    secondary: GENERATED_RAMPS.brandText.secondary.toUpperCase(),
    tertiary: GENERATED_RAMPS.brandText.tertiary.toUpperCase(),
    inverse: GENERATED_RAMPS.brandText.inverse.toUpperCase(),
  },

  /**
   * Borders for workspace and translucent material layers.
   */
  border: {
    default: GENERATED_SCALES.brandBorder.default,
    hover: GENERATED_SCALES.brandBorder.hover,
    strong: GENERATED_SCALES.brandBorder.strong,
    accent: GENERATED_SCALES.brandBorder.accent,
  },

  /**
   * Semantic Colors
   * Semantic status colors.
   */
  status: {
    success: GENERATED_RAMPS.blue[500].toUpperCase(), // clear Buffalo blue — live/active/done
    warning: GENERATED_RAMPS.amber[500].toUpperCase(),
    error: GENERATED_RAMPS.red[500].toUpperCase(),
    info: GENERATED_RAMPS.brandText.secondary.toUpperCase(),
  },
} as const;
