/**
 * Design System v2 - Typography Tokens
 * "Effortless Premium" - Clear hierarchy, confident typography
 *
 * Only 6 sizes. If you need another size, you're doing it wrong.
 */

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// FONT FAMILIES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const fontFamily = {
  sans: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  mono: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// FONT WEIGHTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const fontWeight = {
  regular: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPE SCALE
// 6 sizes only - display, title, heading, body, small, caption
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const typeScale = {
  /** Page titles (rare) - 32px Bold */
  display: {
    fontSize: "32px",
    lineHeight: 1.2,
    fontWeight: fontWeight.bold,
    letterSpacing: "-0.02em",
  },

  /** Section headers - 24px Semibold */
  title: {
    fontSize: "24px",
    lineHeight: 1.3,
    fontWeight: fontWeight.semibold,
    letterSpacing: "-0.02em",
  },

  /** Card titles, important - 18px Medium */
  heading: {
    fontSize: "18px",
    lineHeight: 1.4,
    fontWeight: fontWeight.medium,
    letterSpacing: "-0.01em",
  },

  /** Default body text - 16px Regular */
  body: {
    fontSize: "16px",
    lineHeight: 1.5,
    fontWeight: fontWeight.regular,
    letterSpacing: "0",
  },

  /** Secondary text - 14px Regular */
  small: {
    fontSize: "14px",
    lineHeight: 1.5,
    fontWeight: fontWeight.regular,
    letterSpacing: "0",
  },

  /** Labels, badges, caps - 12px Medium */
  caption: {
    fontSize: "12px",
    lineHeight: 1.4,
    fontWeight: fontWeight.medium,
    letterSpacing: "0.02em",
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SEMANTIC TEXT STYLES
// Pre-composed styles for common use cases
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const textStyles = {
  /** Page title - white, display size */
  pageTitle: {
    ...typeScale.display,
    color: "#FFFFFF",
  },

  /** Section title - white, title size */
  sectionTitle: {
    ...typeScale.title,
    color: "#FFFFFF",
  },

  /** Card title - white, heading size */
  cardTitle: {
    ...typeScale.heading,
    color: "#FFFFFF",
  },

  /** Body text - secondary color */
  bodyText: {
    ...typeScale.body,
    color: "#A3A3A3",
  },

  /** Small text - secondary color */
  smallText: {
    ...typeScale.small,
    color: "#A3A3A3",
  },

  /** Label - tertiary color, uppercase */
  label: {
    ...typeScale.caption,
    color: "#525252",
    textTransform: "uppercase" as const,
  },

  /** Hint text - tertiary color */
  hint: {
    ...typeScale.small,
    color: "#525252",
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// COMBINED EXPORT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const typography = {
  fontFamily,
  fontWeight,
  scale: typeScale,
  styles: textStyles,
} as const;

// Type exports
export type TypeScale = typeof typeScale;
export type TextStyles = typeof textStyles;
