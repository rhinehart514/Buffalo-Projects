/**
 * Buffalo Projects Brand Tokens
 *
 * Official Buffalo Projects brand colors aligned with .pen design system.
 * Primary accent: Blue (#3B82F6) — subtle, ambient, never loud
 * Aesthetic: Dark glassmorphism, futuristic, translucent surfaces
 *
 * @example
 * import { BUFFALO_BRAND } from '@/tokens/brand';
 *
 * <button style={{ backgroundColor: BUFFALO_BRAND.accent.primary }}>
 *   Buffalo Projects CTA
 * </button>
 */

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS BRAND COLORS (aligned with .pen)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const BUFFALO_BRAND = {
  /**
   * Primary Accent - Blue (#3B82F6)
   * From .pen: accent-primary — used subtly, ambient glow, not saturated fills
   */
  accent: {
    primary: "#3B82F6",
    hover: "#2563EB",
    active: "#1D4ED8",
    light: "#60A5FA",
    dark: "#1E40AF",
    subtle: "rgba(59, 130, 246, 0.06)", // $accent-muted from .pen
    glow: "rgba(59, 130, 246, 0.094)", // $accent-glow from .pen
  },

  /**
   * Surface System - Dark Glassmorphism
   * From .pen: glass-fill based, not opaque surfaces
   */
  surface: {
    primary: "#0A0D14", // $bg from .pen
    secondary: "#0E1119", // $surface-primary from .pen
    elevated: "rgba(20, 24, 36, 0.25)", // translucent elevated
    hover: "#252838", // $surface-hover from .pen
  },

  /**
   * Text Colors
   * From .pen: foreground-primary, foreground-secondary, text-tertiary
   */
  text: {
    primary: "#EAEDF3", // from .pen $foreground-primary
    secondary: "#8B8FA5", // from .pen $foreground-secondary
    tertiary: "#5C6078", // from .pen $text-tertiary
    inverse: "#0A0D14", // from .pen $foreground-inverse
  },

  /**
   * Glass Borders
   * From .pen: glass tokens — the core of the glassmorphism system
   */
  border: {
    default: "rgba(255, 255, 255, 0.063)", // #FFFFFF10
    hover: "rgba(255, 255, 255, 0.075)", // #FFFFFF14
    strong: "rgba(255, 255, 255, 0.094)", // #FFFFFF18
    accent: "rgba(59, 130, 246, 0.094)", // #3B82F618 — subtle blue
  },

  /**
   * Glass Surfaces — platform-wide, not just public profile
   * From .pen: glass-fill, glass-border, backdrop blur 56px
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
   * From .pen: success (#5CB85C), warning (#F59E0B), danger (#E85D5D)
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
 * Buffalo Projects Brand Guidelines — Dark Glassmorphism
 *
 * GLASS SURFACES (platform-wide):
 * - Card fill: rgba(255,255,255,0.024) with backdrop-filter: blur(56px)
 * - Card border: rgba(255,255,255,0.063) inside, 1px
 * - Inner top-edge highlight: rgba(255,255,255,0.03) for glass depth
 * - Corner radius: 20px for cards, 14px for rows, 12px for buttons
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
  theme: "dark-glassmorphism",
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
