/**
 * Buffalo Projects Brand Tokens
 *
 * Official Buffalo Projects brand tokens.
 * Primary accent: Buffalo blue, used for focus, selection, links,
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
   * Primary Accent - Buffalo blue.
   * Used for focus, selection, links, and primary action.
   */
  accent: {
    primary: "#2196F3",
    hover: "#1E88E5",
    active: "#1976D2",
    light: "#E3F2FD",
    dark: "#0D47A1",
    subtle: "rgba(33, 150, 243, 0.1)",
    glow: "rgba(33, 150, 243, 0.24)",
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
   * Semantic Colors
   * Semantic status colors.
   */
  status: {
    success: "#2196F3", // clear brand blue — live/active/done
    warning: "#D99126",
    error: "#C76060",
    info: "#D4D4D4",
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CONVENIENCE EXPORTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const BUFFALO_ACCENT = BUFFALO_BRAND.accent.primary;
export const BUFFALO_BLUE = "#2196F3";
