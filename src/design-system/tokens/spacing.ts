/**
 * Design System v2 - Spacing Tokens
 * "Effortless Premium" - Breathing room, 8px grid
 *
 * Base unit: 8px
 * All spacing derives from this base.
 */

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SPACING SCALE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const space = {
  /** 4px - Icon + label gap */
  1: "4px",
  /** 8px - Compact gaps, related items */
  2: "8px",
  /** 12px - Tight padding */
  3: "12px",
  /** 16px - Standard gaps (default) */
  4: "16px",
  /** 20px - Medium padding */
  5: "20px",
  /** 24px - Comfortable gaps, card padding */
  6: "24px",
  /** 32px - Section gaps */
  8: "32px",
  /** 40px - Large section gaps */
  10: "40px",
  /** 48px - Page section gaps */
  12: "48px",
  /** 64px - Major section dividers */
  16: "64px",
} as const;

// Numeric values for calculations
export const spaceNumeric = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// LAYOUT SPACING
// Responsive page margins and max widths
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const layout = {
  /** Page margins by breakpoint */
  pageMargin: {
    mobile: "16px",
    tablet: "32px",
    desktop: "48px",
  },

  /** Maximum content width */
  maxWidth: {
    content: "1200px",
    narrow: "768px",
    wide: "1400px",
  },

  /** Section gaps */
  sectionGap: {
    mobile: "32px",
    tablet: "40px",
    desktop: "48px",
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// COMPONENT SPACING
// Padding presets for common components
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const componentSpacing = {
  /** Card padding variants */
  card: {
    compact: space[4], // 16px
    default: space[6], // 24px
    spacious: space[8], // 32px
  },

  /** Card gap (between cards in grid) */
  cardGap: {
    mobile: space[3], // 12px
    desktop: space[4], // 16px
  },

  /** Button padding */
  button: {
    sm: { x: space[3], y: space[2] }, // 12px 8px
    md: { x: space[5], y: "10px" }, // 20px 10px
    lg: { x: space[6], y: space[3] }, // 24px 12px
  },

  /** Input padding */
  input: {
    x: "14px",
    y: "10px",
  },

  /** Modal padding */
  modal: {
    header: space[6], // 24px
    content: space[6], // 24px
    footer: space[6], // 24px
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BORDER RADIUS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const radius = {
  /** Buttons, badges, inputs */
  sm: "6px",
  /** Small cards, dropdowns */
  md: "8px",
  /** Cards, modals (default) */
  lg: "12px",
  /** Large cards, hero images */
  xl: "16px",
  /** Pills, avatars */
  full: "9999px",
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Z-INDEX SCALE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const zIndex = {
  base: 0,
  dropdown: 100,
  sticky: 200,
  modal: 300,
  toast: 400,
  tooltip: 500,
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// COMBINED EXPORT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const spacing = {
  space,
  spaceNumeric,
  layout,
  component: componentSpacing,
  radius,
  zIndex,
} as const;

// Type exports
export type Space = typeof space;
export type Layout = typeof layout;
export type Radius = typeof radius;
export type ZIndex = typeof zIndex;
