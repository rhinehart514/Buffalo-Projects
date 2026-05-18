/**
 * Buffalo Projects Brand Tokens
 *
 * Official Buffalo Projects brand tokens.
 * Primary accent: Buffalo blue (#3B82F6), used for focus, selection,
 * links, and primary actions.
 * Aesthetic: calm evidence workspace with restrained material layers.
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
   * Primary Accent - Blue (#3B82F6)
   * Used subtly for focus, selection, links, and primary action.
   */
  accent: {
    primary: "#3B82F6",
    hover: "#2563EB",
    active: "#1D4ED8",
    light: "#60A5FA",
    dark: "#1E40AF",
    subtle: "rgba(59, 130, 246, 0.06)",
    glow: "rgba(59, 130, 246, 0.094)",
  },

  /**
   * Surface system for dense project and evidence workspaces.
   */
  surface: {
    primary: "#0A0D14",
    secondary: "#0E1119",
    elevated: "rgba(20, 24, 36, 0.25)",
    hover: "#252838",
  },

  /**
   * Text Colors
   * Text hierarchy.
   */
  text: {
    primary: "#EAEDF3",
    secondary: "#8B8FA5",
    tertiary: "#5C6078",
    inverse: "#0A0D14",
  },

  /**
   * Borders for workspace and translucent material layers.
   */
  border: {
    default: "rgba(255, 255, 255, 0.063)", // #FFFFFF10
    hover: "rgba(255, 255, 255, 0.075)", // #FFFFFF14
    strong: "rgba(255, 255, 255, 0.094)", // #FFFFFF18
    accent: "rgba(59, 130, 246, 0.094)", // #3B82F618 — subtle blue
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
    success: "#5CB85C",
    warning: "#F59E0B",
    error: "#E85D5D",
    info: "#3B82F6",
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
 * BLUE ACCENT — SUBTLE, NOT LOUD:
 * - Blue (#3B82F6) is ambient — used at low opacity for backgrounds
 * - Active states: rgba(59,130,246,0.06) background, rgba(59,130,246,0.094) border
 * - Text accents: #3B82F6 at reduced opacity where possible
 * - Never use full saturated blue as a large surface fill
 *
 * TEXT HIERARCHY:
 * - Primary: #EAEDF3 (near white)
 * - Secondary: #8B8FA5 (muted)
 * - Tertiary: #5C6078 (de-emphasized)
 *
 * ACCESSIBILITY:
 * - All text meets WCAG AA standards (4.5:1 contrast)
 * - Focus states use blue (#3B82F6) ring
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
