/**
 * Buffalo Projects - Semantic Color Tokens
 *
 * Maps primitive colors to specific use cases and contexts.
 * USE THESE in components, not the primitives.
 *
 * Product identity: evidence workspace with restrained neutral ink.
 *
 * @see primitives/colors.ts for raw color values
 */

import { COLOR_PRIMITIVES } from "../primitives/colors";

export const PUBLIC_EDITORIAL = {
  canvas: COLOR_PRIMITIVES.editorial.canvas,
  ink: COLOR_PRIMITIVES.editorial.ink,
  muted: COLOR_PRIMITIVES.editorial.muted,
  line: COLOR_PRIMITIVES.editorial.line,
  accent: COLOR_PRIMITIVES.editorial.accent,
  map: {
    land: COLOR_PRIMITIVES.editorial.mapLand,
    water: COLOR_PRIMITIVES.editorial.mapWater,
    park: COLOR_PRIMITIVES.editorial.mapPark,
    building: COLOR_PRIMITIVES.editorial.mapBuilding,
    road: COLOR_PRIMITIVES.editorial.mapRoad,
    boundary: COLOR_PRIMITIVES.editorial.mapBoundary,
    label: COLOR_PRIMITIVES.editorial.mapLabel,
    halo: COLOR_PRIMITIVES.editorial.mapHalo,
    event: COLOR_PRIMITIVES.editorial.mapEvent,
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BACKGROUND COLORS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const BACKGROUND = {
  // Canvas - app background
  canvas: COLOR_PRIMITIVES.neutral[0],

  // Surface layers for inspectable project and evidence workspaces.
  surface: {
    base: COLOR_PRIMITIVES.neutral[50], // #111111
    secondary: COLOR_PRIMITIVES.neutral[100], // #171717
    elevated: COLOR_PRIMITIVES.neutral[150], // translucent elevated
  },

  // Interactive backgrounds
  interactive: {
    default: COLOR_PRIMITIVES.neutral[100],
    hover: "rgba(255, 255, 255, 0.04)",
    active: "rgba(255, 255, 255, 0.05)",
  },

  // Semantic backgrounds.
  primary: {
    default: COLOR_PRIMITIVES.neutral[950],
    hover: COLOR_PRIMITIVES.neutral[800],
    active: COLOR_PRIMITIVES.neutral[900],
    subtle: "rgba(255, 255, 255, 0.06)",
  },

  success: {
    default: COLOR_PRIMITIVES.blue[500],
    hover: COLOR_PRIMITIVES.blue[600],
    subtle: COLOR_PRIMITIVES.semantic.successMuted,
    glow: COLOR_PRIMITIVES.semantic.successGlow,
  },

  warning: {
    default: COLOR_PRIMITIVES.amber[500],
    hover: COLOR_PRIMITIVES.amber[600],
    subtle: COLOR_PRIMITIVES.semantic.warningMuted,
    glow: COLOR_PRIMITIVES.semantic.warningGlow,
  },

  error: {
    default: COLOR_PRIMITIVES.red[500],
    hover: COLOR_PRIMITIVES.red[600],
    subtle: COLOR_PRIMITIVES.semantic.dangerMuted,
    glow: COLOR_PRIMITIVES.semantic.dangerGlow,
  },

  info: {
    default: COLOR_PRIMITIVES.neutral[700],
    hover: COLOR_PRIMITIVES.neutral[600],
    subtle: COLOR_PRIMITIVES.semantic.infoMuted,
    glow: COLOR_PRIMITIVES.semantic.infoGlow,
  },

  // Dividers.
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
  // Default text hierarchy.
  primary: COLOR_PRIMITIVES.neutral[900], // #F5F5F5
  secondary: COLOR_PRIMITIVES.neutral[600], // #A3A3A3
  tertiary: COLOR_PRIMITIVES.neutral[500],
  quaternary: COLOR_PRIMITIVES.neutral[400],
  disabled: COLOR_PRIMITIVES.neutral[400],

  // Inverse text (on dark backgrounds when in light mode, vice versa)
  inverse: COLOR_PRIMITIVES.neutral[0],

  // Semantic text colors.
  success: COLOR_PRIMITIVES.blue[500], // #2196F3 — clear brand blue (live/active)
  warning: COLOR_PRIMITIVES.amber[500], // #D99126
  error: COLOR_PRIMITIVES.red[500], // #C76060
  info: COLOR_PRIMITIVES.neutral[700],

  // Interactive text (neutral primary)
  link: {
    default: COLOR_PRIMITIVES.neutral[900],
    hover: COLOR_PRIMITIVES.neutral[800],
    active: COLOR_PRIMITIVES.neutral[700],
    visited: COLOR_PRIMITIVES.neutral[700],
  },

  // On colored backgrounds
  onPrimary: COLOR_PRIMITIVES.neutral[1000],
  onSuccess: COLOR_PRIMITIVES.neutral[0],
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

  // Interactive borders
  interactive: {
    default: COLOR_PRIMITIVES.neutral[200],
    hover: COLOR_PRIMITIVES.neutral[300],
    focus: COLOR_PRIMITIVES.neutral[900],
    active: COLOR_PRIMITIVES.neutral[800],
  },

  // Semantic borders
  primary: COLOR_PRIMITIVES.neutral[900],
  success: COLOR_PRIMITIVES.blue[400], // #42A5F5 — lifted brand blue (live/active)
  warning: COLOR_PRIMITIVES.amber[500],
  error: COLOR_PRIMITIVES.red[600],
  info: COLOR_PRIMITIVES.neutral[700],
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

  // Semantic icons.
  success: COLOR_PRIMITIVES.blue[500], // #2196F3 — clear brand blue (live/active)
  warning: COLOR_PRIMITIVES.amber[500], // #D99126
  error: COLOR_PRIMITIVES.red[500], // #C76060
  info: COLOR_PRIMITIVES.neutral[700],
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
export type PublicEditorialColor = typeof PUBLIC_EDITORIAL;
