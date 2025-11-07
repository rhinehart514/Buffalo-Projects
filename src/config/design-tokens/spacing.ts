/**
 * Spacing Design Tokens
 * 4px base grid system for consistent spatial rhythm
 */

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SPACING SCALE (4px Base Grid)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export const spacing = {
  0: '0',           // 0px
  1: '0.25rem',     // 4px
  2: '0.5rem',      // 8px
  3: '0.75rem',     // 12px
  4: '1rem',        // 16px
  5: '1.25rem',     // 20px
  6: '1.5rem',      // 24px
  8: '2rem',        // 32px
  10: '2.5rem',     // 40px
  12: '3rem',       // 48px
  16: '4rem',       // 64px
  20: '5rem',       // 80px
  24: '6rem',       // 96px
  32: '8rem',       // 128px
  40: '10rem',      // 160px
  48: '12rem',      // 192px
  64: '16rem',      // 256px
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SEMANTIC SPACING (Component-Specific)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export const component = {
  // Padding
  padding: {
    button: {
      sm: `${spacing[2]} ${spacing[4]}`,    // 8px 16px
      md: `${spacing[3]} ${spacing[6]}`,    // 12px 24px
      lg: `${spacing[4]} ${spacing[8]}`,    // 16px 32px
    },
    card: spacing[6],                        // 24px
    input: `${spacing[3]} ${spacing[4]}`,   // 12px 16px
    section: {
      mobile: spacing[6],                    // 24px
      desktop: spacing[12],                  // 48px
    },
  },

  // Gaps (Flexbox/Grid)
  gap: {
    tight: spacing[2],       // 8px
    base: spacing[4],        // 16px
    relaxed: spacing[6],     // 24px
    loose: spacing[8],       // 32px
  },

  // Margins
  margin: {
    section: {
      mobile: spacing[12],   // 48px
      desktop: spacing[20],  // 80px
    },
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BORDER RADIUS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export const radius = {
  none: '0',
  sm: '0.375rem',    // 6px
  base: '0.5rem',    // 8px
  md: '0.75rem',     // 12px
  lg: '1rem',        // 16px
  xl: '1.5rem',      // 24px
  '2xl': '2rem',     // 32px
  full: '9999px',    // Pill shape
} as const;

// Component-specific radius
export const componentRadius = {
  button: radius.base,    // 8px
  card: radius.xl,        // 24px
  input: radius.md,       // 12px
  badge: radius.sm,       // 6px
  dialog: radius.xl,      // 24px
  avatar: radius.full,    // Circle
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CONTAINER WIDTHS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export const container = {
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
  '2xl': '1536px',
  full: '100%',
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Z-INDEX SCALE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export const zIndex = {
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

// Type exports
export type Spacing = keyof typeof spacing;
export type Radius = keyof typeof radius;
export type Container = keyof typeof container;
export type ZIndex = keyof typeof zIndex;
