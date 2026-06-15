/**
 * Primitive Effect Tokens
 *
 * Shadows, border radius, opacity, and other visual effects.
 * DO NOT use directly - reference through semantic tokens.
 *
 * BORDER_RADIUS / BORDER_WIDTH / BLUR are GENERATED from
 * src/tokens/source/scale.tokens.json (`pnpm tokens:build`). BOX_SHADOW,
 * OPACITY, Z_INDEX, BACKDROP_BLUR stay hand-authored (composite / not yet
 * single-sourced).
 *
 * @see ../source/scale.tokens.json for the scale source of truth
 * @see semantic/surfaces.ts for component-specific effect mappings
 */

import { GENERATED_SCALES } from "../generated/scales";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BORDER RADIUS — control / card / shell steps; one quiet corner language.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const BORDER_RADIUS = GENERATED_SCALES.radius;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BOX SHADOWS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const BOX_SHADOW = {
  none: "none",
  sm: "0 1px 2px 0 rgba(0, 0, 0, 0.25)",
  DEFAULT: "0 2px 8px 0 rgba(0, 0, 0, 0.25)",
  md: "0 4px 12px 0 rgba(0, 0, 0, 0.25)",
  lg: "0 8px 24px 0 rgba(0, 0, 0, 0.3)",
  xl: "0 16px 48px 0 rgba(0, 0, 0, 0.35)",
  "2xl": "0 25px 50px -12px rgba(0, 0, 0, 0.4)",
  inner: "inset 0 2px 4px 0 rgba(0, 0, 0, 0.2)",
  // Special shadows
  glow: "0 8px 24px rgba(0, 0, 0, 0.3)",
  soft: "0 4px 12px rgba(0, 0, 0, 0.25)",
  // Colored shadows (for Vercel-style effects)
  "glow-neutral": "0 8px 24px rgba(0, 0, 0, 0.3)",
  "glow-muted": "0 8px 24px rgba(0, 0, 0, 0.3)",
  "glow-green": "0 8px 24px rgba(34, 197, 94, 0.3)",
  "glow-red": "0 8px 24px rgba(239, 68, 68, 0.3)",
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OPACITY
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const OPACITY = {
  0: "0",
  5: "0.05",
  10: "0.1",
  15: "0.15",
  20: "0.2",
  25: "0.25",
  30: "0.3",
  40: "0.4",
  50: "0.5",
  60: "0.6",
  70: "0.7",
  75: "0.75",
  80: "0.8",
  90: "0.9",
  95: "0.95",
  100: "1",
} as const;

// Semantic opacity roles — reference these (or the Tailwind aliases
// `opacity-disabled` / `opacity-secondary` / …) for state dimming instead of
// ad-hoc `opacity-30/50/60`. One scale so a disabled control always reads the
// same weight whether it's a button, icon, or row. `hidden`/`visible` are the
// two ends; `ghost` is the faintest legible trace (placeholder scaffolds).
export const OPACITY_ROLE = {
  hidden: OPACITY[0], // fully removed (enter/exit start)
  ghost: OPACITY[30], // faint scaffold / inactive affordance
  disabled: OPACITY[50], // the one disabled weight (matches button:disabled)
  secondary: OPACITY[70], // de-emphasized but still legible
  visible: OPACITY[100], // full presence
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BLUR
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const BLUR = GENERATED_SCALES.blur;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BORDER WIDTH
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const BORDER_WIDTH = GENERATED_SCALES.borderWidth;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Z-INDEX SCALE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const Z_INDEX = {
  0: 0,
  10: 10,
  20: 20,
  30: 30,
  40: 40,
  50: 50,
  auto: "auto",
  // Named layers
  base: 0,
  dropdown: 1000,
  sticky: 1020,
  fixed: 1030,
  "modal-backdrop": 1040,
  modal: 1050,
  popover: 1060,
  tooltip: 1070,
  toast: 1080,
  max: 9999,
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BACKDROP BLUR (for glass effects)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const BACKDROP_BLUR = {
  none: "blur(0)",
  sm: "blur(4px)",
  DEFAULT: "blur(8px)",
  md: "blur(12px)",
  lg: "blur(16px)",
  xl: "blur(24px)",
  "2xl": "blur(40px)",
  "3xl": "blur(64px)",
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPE EXPORTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type BorderRadius = keyof typeof BORDER_RADIUS;
export type BoxShadow = keyof typeof BOX_SHADOW;
export type Opacity = keyof typeof OPACITY;
export type OpacityRole = keyof typeof OPACITY_ROLE;
export type Blur = keyof typeof BLUR;
export type BorderWidth = keyof typeof BORDER_WIDTH;
export type ZIndex = keyof typeof Z_INDEX;
export type BackdropBlur = keyof typeof BACKDROP_BLUR;
