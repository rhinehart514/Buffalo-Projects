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
  // BLUE SCALE (Live / active / success accent — brand #2F73F0)
  // The single chromatic accent. Carries "live", "done", and active
  // states across the product. Reserved-blue from the brand mark,
  // promoted to the system accent.
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  blue: {
    50: "#eef4fe",
    100: "#d8e6fc",
    200: "#b3ccf9",
    300: "#7fa9f5",
    400: "#4C86F4", // lifted for legibility on near-black surfaces
    500: "#2F73F0", // Brand blue — the live/active/success accent
    600: "#2563D4",
    700: "#1E4FA8",
    800: "#1A3F80",
    900: "#16315E",
    950: "#0F1F3B",
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // GREEN SCALE — RETIRED as an accent (2026-05-29). No longer wired
  // into any semantic token; kept defined only so a stray reference
  // doesn't crash. Use `blue` for live/active/success. Safe to delete
  // once nothing imports it.
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  green: {
    50: "#f0fdf4",
    100: "#dcfce7",
    200: "#bbf7d0",
    300: "#86efac",
    400: "#5CA368",
    500: "#5CA368", // Primary success — desaturated field-green
    600: "#4C8B5A",
    700: "#3D7349",
    800: "#2E5538",
    900: "#1F3A26",
    950: "#142918",
  },

  // Alias for backwards compatibility
  emerald: {
    50: "#f0fdf4",
    100: "#dcfce7",
    200: "#bbf7d0",
    300: "#86efac",
    400: "#5CA368",
    500: "#5CA368",
    600: "#4C8B5A",
    700: "#3D7349",
    800: "#2E5538",
    900: "#1F3A26",
    950: "#142918",
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // RED SCALE
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  red: {
    50: "#fef2f2",
    100: "#fee2e2",
    200: "#fecaca",
    300: "#fca5a5",
    400: "#C76060",
    500: "#C76060", // Primary danger — desaturated brick red
    600: "#A84F4F",
    700: "#883F3F",
    800: "#682F2F",
    900: "#481F1F",
    950: "#2B1414",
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
    400: "#E0A33A",
    500: "#D99126", // Primary warning — muted repair amber
    600: "#B8771E",
    700: "#965E18",
    800: "#754812",
    900: "#54330C",
    950: "#2E1C06",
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
    successMuted: "rgba(47, 115, 240, 0.1)", // #2F73F01A — brand blue
    successGlow: "rgba(47, 115, 240, 0.4)", // #2F73F066 — brand blue
    warningMuted: "rgba(217, 145, 38, 0.1)", // #D991261A
    warningGlow: "rgba(217, 145, 38, 0.4)", // #D9912666
    dangerMuted: "rgba(199, 96, 96, 0.1)", // #C760601A
    dangerGlow: "rgba(199, 96, 96, 0.4)", // #C7606066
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
