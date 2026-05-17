/**
 * Buffalo Projects - Semantic Color Tokens
 *
 * Maps primitive colors to specific use cases and contexts.
 * USE THESE in components, not the primitives.
 *
 * Brand Identity: Dark glassmorphism with blue accent (#3B82F6)
 * Aligned with .pen design system — futuristic, translucent surfaces
 *
 * @see primitives/colors.ts for raw color values
 */

import { COLOR_PRIMITIVES } from "../primitives/colors";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BACKGROUND COLORS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const BACKGROUND = {
  // Canvas - app background
  canvas: COLOR_PRIMITIVES.neutral[0],

  // Surface layers (elevation hierarchy — dark glassmorphism from .pen)
  surface: {
    base: COLOR_PRIMITIVES.neutral[50], // #0A0D14
    secondary: COLOR_PRIMITIVES.neutral[100], // #0E1119
    elevated: COLOR_PRIMITIVES.neutral[150], // translucent elevated
  },

  // Interactive backgrounds
  interactive: {
    default: "rgba(255, 255, 255, 0.024)", // glass-fill level
    hover: "rgba(255, 255, 255, 0.04)",
    active: "rgba(255, 255, 255, 0.05)",
  },

  // Glass surfaces (platform-wide — from .pen)
  glass: {
    fill: COLOR_PRIMITIVES.glass.fill,
    fillElevated: COLOR_PRIMITIVES.glass.fillElevated,
    fillStrong: COLOR_PRIMITIVES.glass.fillStrong,
    border: COLOR_PRIMITIVES.glass.border,
    borderHover: COLOR_PRIMITIVES.glass.borderHover,
    borderStrong: COLOR_PRIMITIVES.glass.borderStrong,
    accentBorder: COLOR_PRIMITIVES.glass.accentBorder,
    accentGlow: COLOR_PRIMITIVES.glass.accentGlow,
  },

  // Semantic backgrounds (blue primary — from .pen)
  primary: {
    default: COLOR_PRIMITIVES.blue[500], // #3B82F6
    hover: COLOR_PRIMITIVES.blue[600], // #2563EB
    active: COLOR_PRIMITIVES.blue[700], // #1D4ED8
    subtle: "rgba(59, 130, 246, 0.06)", // subtle blue background
  },

  success: {
    default: COLOR_PRIMITIVES.green[500], // #5CB85C (from .pen)
    hover: COLOR_PRIMITIVES.green[600],
    subtle: COLOR_PRIMITIVES.semantic.successMuted,
    glow: COLOR_PRIMITIVES.semantic.successGlow,
  },

  warning: {
    default: COLOR_PRIMITIVES.amber[500], // #F59E0B (from .pen)
    hover: COLOR_PRIMITIVES.amber[600],
    subtle: COLOR_PRIMITIVES.semantic.warningMuted,
    glow: COLOR_PRIMITIVES.semantic.warningGlow,
  },

  error: {
    default: COLOR_PRIMITIVES.red[500], // #E85D5D (from .pen)
    hover: COLOR_PRIMITIVES.red[600],
    subtle: COLOR_PRIMITIVES.semantic.dangerMuted,
    glow: COLOR_PRIMITIVES.semantic.dangerGlow,
  },

  info: {
    default: COLOR_PRIMITIVES.blue[500], // #3B82F6 (from .pen)
    hover: COLOR_PRIMITIVES.blue[600],
    subtle: COLOR_PRIMITIVES.semantic.infoMuted,
    glow: COLOR_PRIMITIVES.semantic.infoGlow,
  },

  // Dividers (from .pen)
  divider: {
    default: COLOR_PRIMITIVES.divider.default,
    strong: COLOR_PRIMITIVES.divider.strong,
    light: COLOR_PRIMITIVES.divider.light,
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TEXT COLORS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const TEXT = {
  // Default text hierarchy (from .pen)
  primary: COLOR_PRIMITIVES.neutral[900], // #F5F5F7
  secondary: COLOR_PRIMITIVES.neutral[600], // #9CA0A8
  tertiary: COLOR_PRIMITIVES.neutral[500],
  quaternary: COLOR_PRIMITIVES.neutral[400],
  disabled: COLOR_PRIMITIVES.neutral[400],

  // Inverse text (on dark backgrounds when in light mode, vice versa)
  inverse: COLOR_PRIMITIVES.neutral[0],

  // Semantic text colors (from .pen)
  success: COLOR_PRIMITIVES.green[500], // #5CB85C
  warning: COLOR_PRIMITIVES.amber[500], // #F59E0B
  error: COLOR_PRIMITIVES.red[500], // #E85D5D
  info: COLOR_PRIMITIVES.blue[500], // #3B82F6

  // Interactive text (blue primary)
  link: {
    default: COLOR_PRIMITIVES.blue[500], // #3B82F6
    hover: COLOR_PRIMITIVES.blue[400],
    active: COLOR_PRIMITIVES.blue[600],
    visited: COLOR_PRIMITIVES.purple[600],
  },

  // On colored backgrounds
  onPrimary: COLOR_PRIMITIVES.neutral[1000],
  onSuccess: COLOR_PRIMITIVES.neutral[1000],
  onWarning: COLOR_PRIMITIVES.neutral[0],
  onError: COLOR_PRIMITIVES.neutral[1000],
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BORDER COLORS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const BORDER = {
  // Default borders
  default: COLOR_PRIMITIVES.neutral[200],
  subtle: "rgba(255, 255, 255, 0.08)",
  strong: COLOR_PRIMITIVES.neutral[300],

  // Glass borders (from .pen)
  glass: {
    default: COLOR_PRIMITIVES.glass.border,
    hover: COLOR_PRIMITIVES.glass.borderHover,
  },

  // Interactive borders
  interactive: {
    default: "rgba(255, 255, 255, 0.063)", // glass border
    hover: "rgba(255, 255, 255, 0.075)", // glass border hover
    focus: COLOR_PRIMITIVES.blue[500], // Blue focus
    active: COLOR_PRIMITIVES.blue[600],
  },

  // Semantic borders (blue primary)
  primary: COLOR_PRIMITIVES.blue[500], // #3B82F6
  success: COLOR_PRIMITIVES.emerald[400], // #34D399
  warning: COLOR_PRIMITIVES.amber[500],
  error: COLOR_PRIMITIVES.red[600],
  info: COLOR_PRIMITIVES.blue[600],
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ICON COLORS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const ICON = {
  primary: COLOR_PRIMITIVES.neutral[1000],
  secondary: COLOR_PRIMITIVES.neutral[600],
  tertiary: COLOR_PRIMITIVES.neutral[500],
  disabled: COLOR_PRIMITIVES.neutral[400],
  inverse: COLOR_PRIMITIVES.neutral[0],

  // Semantic icons (from .pen)
  success: COLOR_PRIMITIVES.green[500], // #5CB85C
  warning: COLOR_PRIMITIVES.amber[500], // #F59E0B
  error: COLOR_PRIMITIVES.red[500], // #E85D5D
  info: COLOR_PRIMITIVES.blue[500], // #3B82F6
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OVERLAY COLORS (for modals, tooltips, etc.)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const OVERLAY = {
  backdrop: "rgba(0, 0, 0, 0.6)",
  light: "rgba(0, 0, 0, 0.4)",
  medium: "rgba(0, 0, 0, 0.6)",
  heavy: "rgba(0, 0, 0, 0.8)",
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPE EXPORTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type BackgroundColor = typeof BACKGROUND;
export type TextColor = typeof TEXT;
export type BorderColor = typeof BORDER;
export type IconColor = typeof ICON;
export type OverlayColor = typeof OVERLAY;
