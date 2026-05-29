/**
 * Buffalo Projects Brand Tokens
 *
 * Official Buffalo Projects brand tokens.
 * Primary accent: neutral ink, used for focus, selection, links,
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
   * Primary Accent - Neutral ink.
   * Used for focus, selection, links, and primary action.
   */
  accent: {
    primary: "#171717",
    hover: "#262626",
    active: "#0A0A0A",
    light: "#F5F5F5",
    dark: "#0A0A0A",
    subtle: "rgba(0, 0, 0, 0.05)",
    glow: "rgba(0, 0, 0, 0.08)",
  },

  /**
   * Surface system for dense project and evidence workspaces.
   */
  surface: {
    primary: "#111111",
    secondary: "#171717",
    elevated: "rgba(255, 255, 255, 0.04)",
    hover: "#262626",
  },

  /**
   * Text Colors
   * Text hierarchy.
   */
  text: {
    primary: "#F5F5F5",
    secondary: "#A3A3A3",
    tertiary: "#737373",
    inverse: "#111111",
  },

  /**
   * Borders for workspace and translucent material layers.
   */
  border: {
    default: "rgba(255, 255, 255, 0.063)", // #FFFFFF10
    hover: "rgba(255, 255, 255, 0.075)", // #FFFFFF14
    strong: "rgba(255, 255, 255, 0.094)", // #FFFFFF18
    accent: "rgba(255, 255, 255, 0.12)",
  },

  /**
   * Translucent surfaces. Use only when material depth supports inspection.
   */
  glass: {
    fill: "rgba(255, 255, 255, 0.024)", // #FFFFFF06
    fillElevated: "rgba(255, 255, 255, 0.04)", // #FFFFFF0A
    fillStrong: "rgba(255, 255, 255, 0.05)", // #FFFFFF0C
    border: "rgba(255, 255, 255, 0.063)", // #FFFFFF10
    borderHover: "rgba(255, 255, 255, 0.075)", // #FFFFFF14
    backdrop: "blur(56px)",
  },

  /**
   * Semantic Colors
   * Semantic status colors.
   */
  status: {
    success: "#2F73F0", // brand blue — live/active/done (was field-green)
    warning: "#D99126",
    error: "#C76060",
    info: "#D4D4D4",
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BRAND USAGE GUIDELINES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Buffalo Projects Brand Guidelines
 *
 * SURFACES:
 * - Prefer semantic surface tokens for project objects, rails, and panels.
 * - Use translucent material only when it clarifies layering or inspection.
 * - Keep corner radius consistent across shells, panels, rows, and controls.
 *
 * NEUTRAL ACCENT — TECHNICAL, NOT LOUD:
 * - Ink is used for primary actions and focus
 * - Active states use quiet neutral backgrounds and borders
 * - Avoid saturated color as a large surface fill
 *
 * TEXT HIERARCHY:
 * - Primary: #F5F5F5 (near white)
 * - Secondary: #A3A3A3 (muted)
 * - Tertiary: #737373 (de-emphasized)
 *
 * ACCESSIBILITY:
 * - All text meets WCAG AA standards (4.5:1 contrast)
 * - Focus states use a high-contrast neutral ring
 * - Interactive elements minimum 44px touch target
 */
export const BRAND_GUIDELINES = {
  name: "Buffalo Projects",
  primaryColor: BUFFALO_BRAND.accent.primary,
  theme: "evidence-workspace",
  typography: "Geist Sans",
  contrast: "WCAG AA minimum (4.5:1)",
  accessibility: "WCAG 2.1 Level AA compliant",
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CONVENIENCE EXPORTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const BUFFALO_ACCENT = BUFFALO_BRAND.accent.primary;
export const BUFFALO_SURFACE = BUFFALO_BRAND.surface.primary;
export const BUFFALO_TEXT = BUFFALO_BRAND.text;
export const BUFFALO_BLUE = BUFFALO_BRAND.accent.primary;
export const BUFFALO_DARK = BUFFALO_BRAND.surface.primary;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPE EXPORTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type BuffaloBrand = typeof BUFFALO_BRAND;
export type BuffaloAccent = keyof typeof BUFFALO_BRAND.accent;
export type BuffaloSurface = keyof typeof BUFFALO_BRAND.surface;
export type BuffaloText = keyof typeof BUFFALO_BRAND.text;
export type BuffaloBorder = keyof typeof BUFFALO_BRAND.border;
export type BuffaloStatus = keyof typeof BUFFALO_BRAND.status;
