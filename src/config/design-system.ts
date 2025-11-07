/**
 * Buffalo Projects Design System
 * Comprehensive design tokens for consistent spacing, typography, and visual hierarchy
 *
 * @deprecated Use @/config/design-tokens instead
 * This file will be removed in v2.0.0
 *
 * Migration:
 *   import { colors } from '@/config/design-tokens/colors';
 *   import { spacing } from '@/config/design-tokens/spacing';
 *   import { button, card, input } from '@/config/design-tokens/components';
 *   import { tokens } from '@/config/design-tokens'; // All tokens
 *
 * All design tokens have been migrated to the modular design-tokens/ directory
 * for better tree-shaking, organization, and maintainability.
 */

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SPACING SCALE (8px base unit)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export const SPACING = {
  0: "0",
  1: "0.25rem", // 4px
  2: "0.5rem", // 8px - Base unit
  3: "0.75rem", // 12px
  4: "1rem", // 16px
  5: "1.25rem", // 20px
  6: "1.5rem", // 24px
  8: "2rem", // 32px
  10: "2.5rem", // 40px
  12: "3rem", // 48px
  16: "4rem", // 64px
  20: "5rem", // 80px
  24: "6rem", // 96px
  32: "8rem", // 128px
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPOGRAPHY SCALE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export const TYPOGRAPHY = {
  // Display (Hero sections)
  displayLarge: {
    fontSize: "3.75rem", // 60px
    lineHeight: "1.1",
    letterSpacing: "-0.02em",
    fontWeight: 700,
  },
  displayMedium: {
    fontSize: "3rem", // 48px
    lineHeight: "1.1",
    letterSpacing: "-0.02em",
    fontWeight: 700,
  },

  // Headings
  h1: {
    fontSize: "2.25rem", // 36px
    lineHeight: "1.2",
    letterSpacing: "-0.01em",
    fontWeight: 700,
  },
  h2: {
    fontSize: "1.875rem", // 30px
    lineHeight: "1.3",
    letterSpacing: "-0.01em",
    fontWeight: 600,
  },
  h3: {
    fontSize: "1.5rem", // 24px
    lineHeight: "1.4",
    fontWeight: 600,
  },
  h4: {
    fontSize: "1.25rem", // 20px
    lineHeight: "1.4",
    fontWeight: 600,
  },
  h5: {
    fontSize: "1.125rem", // 18px
    lineHeight: "1.5",
    fontWeight: 600,
  },
  h6: {
    fontSize: "1rem", // 16px
    lineHeight: "1.5",
    fontWeight: 600,
  },

  // Body text
  bodyLarge: {
    fontSize: "1.125rem", // 18px
    lineHeight: "1.7",
  },
  bodyBase: {
    fontSize: "1rem", // 16px
    lineHeight: "1.6",
  },
  bodySmall: {
    fontSize: "0.875rem", // 14px
    lineHeight: "1.6",
  },

  // UI text
  caption: {
    fontSize: "0.75rem", // 12px
    lineHeight: "1.5",
    textTransform: "uppercase" as const,
    letterSpacing: "0.08em",
    fontWeight: 500,
  },
  overline: {
    fontSize: "0.625rem", // 10px
    lineHeight: "1.4",
    textTransform: "uppercase" as const,
    letterSpacing: "0.12em",
    fontWeight: 600,
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BORDER RADIUS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export const RADIUS = {
  sm: "0.5rem", // 8px
  md: "0.75rem", // 12px
  lg: "1rem", // 16px
  xl: "1.5rem", // 24px
  "2xl": "2rem", // 32px
  full: "9999px",
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Z-INDEX SCALE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export const Z_INDEX = {
  base: 0,
  dropdown: 100,
  sticky: 200,
  fixed: 300,
  modalBackdrop: 400,
  modal: 500,
  popover: 600,
  tooltip: 700,
  notification: 800,
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BREAKPOINTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export const BREAKPOINTS = {
  sm: "640px",
  md: "768px",
  lg: "1024px",
  xl: "1280px",
  "2xl": "1536px",
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ANIMATION TIMING
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export const ANIMATION = {
  duration: {
    fast: "150ms",
    base: "250ms",
    slow: "350ms",
    slower: "500ms",
  },
  easing: {
    easeIn: "cubic-bezier(0.4, 0, 1, 1)",
    easeOut: "cubic-bezier(0, 0, 0.2, 1)",
    easeInOut: "cubic-bezier(0.4, 0, 0.2, 1)",
    spring: "cubic-bezier(0.34, 1.56, 0.64, 1)",
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CONTAINER WIDTHS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export const CONTAINER = {
  sm: "640px",
  md: "768px",
  lg: "1024px",
  xl: "1280px",
  "2xl": "1400px",
  full: "100%",
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// VISUAL HIERARCHY WEIGHTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export const HIERARCHY = {
  primary: {
    // Hero / Most important content
    scale: 1.2,
    shadow: "0 4px 24px rgba(37, 99, 235, 0.15)",
    borderWidth: "2px",
  },
  secondary: {
    // Supporting content
    scale: 1.0,
    shadow: "0 2px 12px rgba(0, 0, 0, 0.08)",
    borderWidth: "1px",
  },
  tertiary: {
    // Background elements
    scale: 0.95,
    shadow: "none",
    borderWidth: "1px",
  },
} as const;
