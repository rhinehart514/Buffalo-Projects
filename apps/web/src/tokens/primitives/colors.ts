/**
 * Buffalo Projects - Primitive Color Tokens
 *
 * Raw color values - DO NOT use directly in components.
 * These are the foundation for semantic tokens.
 *
 * Product identity: evidence workspace with restrained neutral ink.
 * Raw values support semantic tokens. Components should not import these.
 *
 * @see semantic/colors.ts for component-specific color mappings
 */

export const COLOR_PRIMITIVES = {
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // NEUTRAL SCALE
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  neutral: {
    0: "#080808", // Neutral near-black
    50: "#111111", // Dark workspace background
    100: "#171717", // Dark elevated surface
    150: "#1f1f1f66", // Translucent elevated surface
    200: "#262626", // Borders / elevated opaque
    300: "#333333", // Surface hover
    400: "#737373", // Tertiary text
    500: "#737373", // Tertiary text
    600: "#A3A3A3", // Secondary text
    700: "#D4D4D4", // Light text
    800: "#E5E5E5", // Lighter text
    900: "#F5F5F5", // Primary text
    950: "#FAFAFA", // Almost white
    1000: "#FFFFFF", // Pure white
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // GREEN SCALE
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  green: {
    50: "#f0fdf4",
    100: "#dcfce7",
    200: "#bbf7d0",
    300: "#86efac",
    400: "#5CB85C",
    500: "#5CB85C", // Primary success
    600: "#4CA64C",
    700: "#3D8B3D",
    800: "#2E6B2E",
    900: "#1F4A1F",
    950: "#14331A",
  },

  // Alias for backwards compatibility
  emerald: {
    50: "#f0fdf4",
    100: "#dcfce7",
    200: "#bbf7d0",
    300: "#86efac",
    400: "#5CB85C",
    500: "#5CB85C",
    600: "#4CA64C",
    700: "#3D8B3D",
    800: "#2E6B2E",
    900: "#1F4A1F",
    950: "#14331A",
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // RED SCALE
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  red: {
    50: "#fef2f2",
    100: "#fee2e2",
    200: "#fecaca",
    300: "#fca5a5",
    400: "#E85D5D",
    500: "#E85D5D", // Primary danger
    600: "#D64545",
    700: "#B93333",
    800: "#991b1b",
    900: "#7f1d1d",
    950: "#450a0a",
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // ORANGE SCALE (Warning)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  orange: {
    50: "#fff7ed",
    100: "#ffedd5",
    200: "#fed7aa",
    300: "#fdba74",
    400: "#fb923c",
    500: "#f97316",
    600: "#ea580c",
    700: "#c2410c",
    800: "#9a3412",
    900: "#7c2d12",
    950: "#431407",
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // AMBER SCALE (Warning Alternative)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  amber: {
    50: "#fffbeb",
    100: "#fef3c7",
    200: "#fde68a",
    300: "#fcd34d",
    400: "#fbbf24",
    500: "#f59e0b",
    600: "#d97706",
    700: "#b45309",
    800: "#92400e",
    900: "#78350f",
    950: "#451a03",
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // TRANSLUCENT MATERIAL TOKENS
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  glass: {
    fill: "rgba(255, 255, 255, 0.024)", // #FFFFFF06 — default card surface
    fillElevated: "rgba(255, 255, 255, 0.04)", // #FFFFFF0A — elevated cards
    fillStrong: "rgba(255, 255, 255, 0.05)", // #FFFFFF0C — stat cards
    border: "rgba(255, 255, 255, 0.063)", // #FFFFFF10 — default glass border
    borderHover: "rgba(255, 255, 255, 0.075)", // #FFFFFF14 — hover state
    borderStrong: "rgba(255, 255, 255, 0.094)", // #FFFFFF18 — emphasized
    accentBorder: "rgba(255, 255, 255, 0.12)",
    accentGlow: "rgba(255, 255, 255, 0.1)",
    backdrop: "56px", // blur radius for glass surfaces
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // SEMANTIC MUTED/GLOW TOKENS
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  semantic: {
    successMuted: "rgba(92, 184, 92, 0.1)", // #5CB85C1A
    successGlow: "rgba(92, 184, 92, 0.4)", // #5CB85C66
    warningMuted: "rgba(245, 158, 11, 0.1)", // #F59E0B1A
    warningGlow: "rgba(245, 158, 11, 0.4)", // #F59E0B66
    dangerMuted: "rgba(232, 93, 93, 0.1)", // #E85D5D1A
    dangerGlow: "rgba(232, 93, 93, 0.4)", // #E85D5D66
    infoMuted: "rgba(255, 255, 255, 0.08)",
    infoGlow: "rgba(255, 255, 255, 0.2)",
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // DIVIDER TOKENS
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  divider: {
    default: "rgba(255, 255, 255, 0.04)", // #FFFFFF0A
    strong: "rgba(255, 255, 255, 0.08)", // #FFFFFF14
    light: "rgba(255, 255, 255, 0.05)", // #FFFFFF0C — border-light
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // GLOW TOKENS
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  glow: {
    neutral: "rgba(255, 255, 255, 0.08)",
    muted: "rgba(255, 255, 255, 0.06)",
    accent: "rgba(255, 255, 255, 0.08)",
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // SPECIAL COLORS
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  special: {
    transparent: "transparent",
    current: "currentColor",
    inherit: "inherit",
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPE EXPORTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type ColorPrimitives = typeof COLOR_PRIMITIVES;
export type NeutralScale = keyof typeof COLOR_PRIMITIVES.neutral;
export type GreenScale = keyof typeof COLOR_PRIMITIVES.green;
export type RedScale = keyof typeof COLOR_PRIMITIVES.red;
export type OrangeScale = keyof typeof COLOR_PRIMITIVES.orange;
export type AmberScale = keyof typeof COLOR_PRIMITIVES.amber;
