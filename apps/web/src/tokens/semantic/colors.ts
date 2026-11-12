/**
 * Component-facing color roles derived from primitives.
 * @see ../primitives/colors.ts
 */

import { COLOR_PRIMITIVES } from "../primitives/colors";

export const PUBLIC_EDITORIAL = {
  canvas: COLOR_PRIMITIVES.editorial.canvas,
  canvasSubtle: COLOR_PRIMITIVES.editorial.canvasSubtle,
  surface: COLOR_PRIMITIVES.editorial.surface,
  surfaceRaised: COLOR_PRIMITIVES.editorial.surfaceRaised,
  surfaceHover: COLOR_PRIMITIVES.editorial.surfaceHover,
  surfacePressed: COLOR_PRIMITIVES.editorial.surfacePressed,
  ink: COLOR_PRIMITIVES.editorial.ink,
  muted: COLOR_PRIMITIVES.editorial.muted,
  line: COLOR_PRIMITIVES.editorial.line,
  accent: COLOR_PRIMITIVES.editorial.accent,
  accentInk: COLOR_PRIMITIVES.editorial.accentInk,
  accentText: COLOR_PRIMITIVES.editorial.accentText,
  orientation: COLOR_PRIMITIVES.editorial.orientation,
  status: {
    success: COLOR_PRIMITIVES.editorial.success,
    warning: COLOR_PRIMITIVES.editorial.warning,
    danger: COLOR_PRIMITIVES.editorial.danger,
  },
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

export const BACKGROUND = {
  canvas: COLOR_PRIMITIVES.neutral[0],

  // Surface layers for inspectable project and evidence workspaces.
  surface: {
    base: COLOR_PRIMITIVES.neutral[50],
    secondary: COLOR_PRIMITIVES.neutral[100],
    elevated: COLOR_PRIMITIVES.neutral[150], // opaque elevated
  },

  interactive: {
    default: COLOR_PRIMITIVES.neutral[100],
    hover: COLOR_PRIMITIVES.divider.default,
    active: COLOR_PRIMITIVES.divider.light,
  },

  primary: {
    default: COLOR_PRIMITIVES.neutral[950],
    hover: COLOR_PRIMITIVES.neutral[800],
    active: COLOR_PRIMITIVES.neutral[900],
    subtle: COLOR_PRIMITIVES.glow.muted,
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

  divider: {
    default: COLOR_PRIMITIVES.divider.default,
    strong: COLOR_PRIMITIVES.divider.strong,
    light: COLOR_PRIMITIVES.divider.light,
  },
} as const;

export const TEXT = {
  primary: COLOR_PRIMITIVES.neutral[900],
  secondary: COLOR_PRIMITIVES.neutral[600],
  tertiary: COLOR_PRIMITIVES.neutral[500],
  quaternary: COLOR_PRIMITIVES.neutral[400],
  disabled: COLOR_PRIMITIVES.neutral[400],

  // Inverse text (on dark backgrounds when in light mode, vice versa)
  inverse: COLOR_PRIMITIVES.neutral[0],

  success: COLOR_PRIMITIVES.blue[400], // lifted clear blue for text on dark surfaces
  warning: COLOR_PRIMITIVES.amber[500],
  error: COLOR_PRIMITIVES.red[500],
  info: COLOR_PRIMITIVES.neutral[700],

  link: {
    default: COLOR_PRIMITIVES.neutral[900],
    hover: COLOR_PRIMITIVES.neutral[800],
    active: COLOR_PRIMITIVES.neutral[700],
    visited: COLOR_PRIMITIVES.neutral[700],
  },

  onPrimary: COLOR_PRIMITIVES.neutral[1000],
  onSuccess: COLOR_PRIMITIVES.neutral[1000],
  onWarning: COLOR_PRIMITIVES.neutral[0],
  onError: COLOR_PRIMITIVES.neutral[1000],
} as const;

export const BORDER = {
  default: COLOR_PRIMITIVES.neutral[200],
  subtle: COLOR_PRIMITIVES.divider.strong,
  strong: COLOR_PRIMITIVES.neutral[300],

  interactive: {
    default: COLOR_PRIMITIVES.neutral[200],
    hover: COLOR_PRIMITIVES.neutral[300],
    focus: COLOR_PRIMITIVES.neutral[900],
    active: COLOR_PRIMITIVES.neutral[800],
  },

  primary: COLOR_PRIMITIVES.neutral[900],
  success: COLOR_PRIMITIVES.blue[400], // lifted Buffalo blue (live/active)
  warning: COLOR_PRIMITIVES.amber[500],
  error: COLOR_PRIMITIVES.red[600],
  info: COLOR_PRIMITIVES.neutral[700],
} as const;

export const ICON = {
  primary: COLOR_PRIMITIVES.neutral[1000],
  secondary: COLOR_PRIMITIVES.neutral[600],
  tertiary: COLOR_PRIMITIVES.neutral[500],
  disabled: COLOR_PRIMITIVES.neutral[400],
  inverse: COLOR_PRIMITIVES.neutral[0],

  success: COLOR_PRIMITIVES.blue[400], // lifted clear blue for icons on dark surfaces
  warning: COLOR_PRIMITIVES.amber[500],
  error: COLOR_PRIMITIVES.red[500],
  info: COLOR_PRIMITIVES.neutral[700],
} as const;
