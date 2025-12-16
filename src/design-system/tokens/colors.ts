/**
 * Design System v2 - Color Tokens
 * "Effortless Premium" - Museum at Night aesthetic
 *
 * Three-layer color system:
 * 1. The Void (backgrounds) - dark foundation
 * 2. The Content (text) - clear hierarchy
 * 3. The Signal (accents) - meaningful color
 */

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// LAYER 1: THE VOID (Backgrounds)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const backgrounds = {
  /** Page background - pure black */
  canvas: "#000000",
  /** Card surfaces - near black */
  surface: "#0A0A0A",
  /** Modals, dropdowns - elevated */
  elevated: "#141414",
  /** Hover states */
  hover: "#1A1A1A",
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// LAYER 2: THE CONTENT (Text)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const text = {
  /** Headlines, important text */
  primary: "#FFFFFF",
  /** Body text, descriptions */
  secondary: "#A3A3A3",
  /** Captions, timestamps, hints */
  tertiary: "#525252",
  /** Disabled states */
  disabled: "#404040",
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// LAYER 3: THE SIGNAL (Accents)
// Color means something happened
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const accents = {
  /** Buffalo Blue - primary actions, links */
  primary: "#0070F3",
  primaryHover: "#0060DF",
  primaryActive: "#0050C0",

  /** Success - published, complete */
  success: "#10B981",
  successHover: "#059669",

  /** Warning - needs attention */
  warning: "#F59E0B",
  warningHover: "#D97706",

  /** Error - destructive, errors */
  error: "#EF4444",
  errorHover: "#DC2626",
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BORDERS & DIVIDERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const borders = {
  /** Card borders - subtle */
  default: "rgba(255, 255, 255, 0.06)",
  /** Hover state borders */
  hover: "rgba(255, 255, 255, 0.10)",
  /** Focus rings */
  focus: "rgba(0, 112, 243, 0.5)",
  /** Section dividers */
  divider: "rgba(255, 255, 255, 0.06)",
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OVERLAYS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const overlays = {
  /** Modal backdrop */
  backdrop: "rgba(0, 0, 0, 0.8)",
  /** Light overlay */
  light: "rgba(0, 0, 0, 0.4)",
  /** Heavy overlay */
  heavy: "rgba(0, 0, 0, 0.9)",
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STATUS DOTS
// Tiny, meaningful, not shouty
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const statusDots = {
  /** Published/Live */
  live: accents.success,
  /** Draft/Private */
  draft: text.tertiary,
  /** In Progress */
  inProgress: accents.primary,
  /** Needs Attention */
  attention: accents.warning,
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// COMBINED EXPORT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const colors = {
  bg: backgrounds,
  text,
  accent: accents,
  border: borders,
  overlay: overlays,
  status: statusDots,
} as const;

// Type exports
export type BackgroundColors = typeof backgrounds;
export type TextColors = typeof text;
export type AccentColors = typeof accents;
export type BorderColors = typeof borders;
export type OverlayColors = typeof overlays;
export type StatusColors = typeof statusDots;
