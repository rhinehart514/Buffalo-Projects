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
    primary: "#2196F3",
    foreground: "#102A36",
    hover: "#42A5F5",
    active: "#1E88E5",
    light: "#E3F2FD",
    dark: "#0D47A1",
    subtle: "rgba(33, 150, 243, 0.1)",
    glow: "rgba(33, 150, 243, 0.24)",
  },

  /**
   * Surface system for dense project and evidence workspaces.
   */
  surface: {
    primary: "#0E1929",
    secondary: "#111F31",
    elevated: "#18283A",
    hover: "#15283C",
  },

  /**
   * Text Colors
   * Text hierarchy.
   */
  text: {
    primary: "#F1F5F6",
    secondary: "#AAB8C5",
    tertiary: "#8193A5",
    inverse: "#101C2F",
  },

  /**
   * Borders for workspace and translucent material layers.
   */
  border: {
    default: "rgba(214, 232, 245, 0.13)",
    hover: "rgba(214, 232, 245, 0.18)",
    strong: "rgba(220, 236, 248, 0.25)",
    accent: "rgba(33, 150, 243, 0.38)",
  },

  /**
   * Semantic Colors
   * Semantic status colors.
   */
  status: {
    success: "#2196F3", // clear Buffalo blue — live/active/done
    warning: "#D99126",
    error: "#C76060",
    info: "#AAB8C5",
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CONVENIENCE EXPORTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const BUFFALO_ACCENT = BUFFALO_BRAND.accent.primary;
export const BUFFALO_BLUE = "#2196F3";
