/**
 * Primitive Typography Tokens
 *
 * Font families, sizes, weights, line heights, and letter spacing.
 * DO NOT use directly in components - use semantic tokens instead.
 *
 * The flat scales (families / sizes / weights / line-heights / tracking) are
 * GENERATED from src/tokens/source/scale.tokens.json (`pnpm tokens:build`).
 * FONT_SIZE_PAIRS below is a composite and stays hand-authored.
 *
 * @see ../source/scale.tokens.json for the scale source of truth
 * @see semantic/typography.ts for component-specific typography mappings
 */

import { GENERATED_SCALES } from "../generated/scales";

export const FONT_FAMILIES = GENERATED_SCALES.fontFamily;

export const FONT_SIZES = GENERATED_SCALES.fontSize;

export const FONT_WEIGHTS = GENERATED_SCALES.fontWeight;

export const LINE_HEIGHTS = GENERATED_SCALES.lineHeight;

// Premium body tracking (-0.011em, Linear/Vercel style); .label is extra-wide
// for uppercase eyebrows.
export const LETTER_SPACING = GENERATED_SCALES.letterSpacing;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// FONT SIZE + LINE HEIGHT COMBINATIONS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Pre-configured font size and line height pairs
 * Following Tailwind's convention: [fontSize, { lineHeight }]
 */
export const FONT_SIZE_PAIRS = {
  xs: ["0.75rem", { lineHeight: "1rem" }], // 12px/16px
  sm: ["0.875rem", { lineHeight: "1.25rem" }], // 14px/20px
  base: ["1rem", { lineHeight: "1.5rem" }], // 16px/24px
  lg: ["1.125rem", { lineHeight: "1.75rem" }], // 18px/28px
  xl: ["1.25rem", { lineHeight: "1.75rem" }], // 20px/28px
  "2xl": ["1.5rem", { lineHeight: "2rem" }], // 24px/32px
  "3xl": ["1.875rem", { lineHeight: "2.25rem" }], // 30px/36px
  "4xl": ["2.25rem", { lineHeight: "2.5rem" }], // 36px/40px
  "5xl": ["3rem", { lineHeight: "1" }], // 48px/48px
  "6xl": ["3.75rem", { lineHeight: "1" }], // 60px/60px
  "7xl": ["4.5rem", { lineHeight: "1" }], // 72px/72px
  "8xl": ["6rem", { lineHeight: "1" }], // 96px/96px
  "9xl": ["8rem", { lineHeight: "1" }], // 128px/128px
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPE EXPORTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type FontFamily = keyof typeof FONT_FAMILIES;
export type FontSize = keyof typeof FONT_SIZES;
export type FontWeight = keyof typeof FONT_WEIGHTS;
export type LineHeight = keyof typeof LINE_HEIGHTS;
export type LetterSpacing = keyof typeof LETTER_SPACING;
export type FontSizePair = keyof typeof FONT_SIZE_PAIRS;
