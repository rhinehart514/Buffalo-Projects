/**
 * Buffalo Projects - Primitive Color Tokens
 *
 * Raw color values - DO NOT use directly in components.
 * These are the foundation for semantic tokens.
 *
 * Brand Identity: Dark glassmorphism with blue accent (#3B82F6)
 * Aligned with .pen design system — futuristic, translucent surfaces
 *
 * @see semantic/colors.ts for component-specific color mappings
 */

export const COLOR_PRIMITIVES = {
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // NEUTRAL SCALE (aligned with .pen design system — dark glassmorphism)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  neutral: {
    0: "#000000", // Pure black
    50: "#0A0D14", // Background (from .pen $bg)
    100: "#0E1119", // Surface primary (from .pen $surface-primary)
    150: "#14182440", // Surface elevated — translucent (from .pen)
    200: "#1E2130", // Borders / elevated opaque
    300: "#252838", // Surface hover
    400: "#5C6078", // Tertiary text (from .pen $text-tertiary)
    500: "#5C6078", // Tertiary text
    600: "#8B8FA5", // Secondary text (from .pen $text-secondary)
    700: "#d4d4d4", // Light text
    800: "#e5e5e5", // Lighter text
    900: "#EAEDF3", // Primary text (from .pen $text-primary)
    950: "#fafafa", // Almost white
    1000: "#ffffff", // Pure white
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // INDIGO SCALE (Primary Brand - from .pen)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  indigo: {
    50: "#eef2ff",
    100: "#e0e7ff",
    200: "#c7d2fe",
    300: "#a5b4fc",
    400: "#818cf8",
    500: "#6366F1", // Primary accent (from .pen accent-primary)
    600: "#4f46e5", // Hover state
    700: "#4338ca", // Active state
    800: "#3730a3",
    900: "#312e81",
    950: "#1e1b4b",
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // BLUE SCALE (Secondary)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  blue: {
    50: "#eff6ff",
    100: "#dbeafe",
    200: "#bfdbfe",
    300: "#93c5fd",
    400: "#60a5fa",
    500: "#3b82f6",
    600: "#2563eb",
    700: "#1d4ed8",
    800: "#1e40af",
    900: "#1e3a8a",
    950: "#172554",
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // GREEN SCALE (Success - from .pen: #5CB85C)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  green: {
    50: "#f0fdf4",
    100: "#dcfce7",
    200: "#bbf7d0",
    300: "#86efac",
    400: "#5CB85C", // Success (from .pen — #5CB85C)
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
  // RED SCALE (Error/Destructive - from .pen: #E85D5D)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  red: {
    50: "#fef2f2",
    100: "#fee2e2",
    200: "#fecaca",
    300: "#fca5a5",
    400: "#E85D5D", // Danger (from .pen — #E85D5D)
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
  // TEAL SCALE (Accent - OpenAI inspired)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  teal: {
    50: "#f0fdfa",
    100: "#ccfbf1",
    200: "#99f6e4",
    300: "#5eead4",
    400: "#2dd4bf",
    500: "#14b8a6",
    600: "#0d9488",
    700: "#0f766e",
    800: "#115e59",
    900: "#134e4a",
    950: "#042f2e",
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // PURPLE SCALE (Accent)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  purple: {
    50: "#faf5ff",
    100: "#f3e8ff",
    200: "#e9d5ff",
    300: "#d8b4fe",
    400: "#c084fc",
    500: "#a855f7",
    600: "#9333ea",
    700: "#7c3aed",
    800: "#6b21a8",
    900: "#581c87",
    950: "#3b0764",
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // GLASS TOKENS (from .pen — platform-wide glassmorphism)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  glass: {
    fill: "rgba(255, 255, 255, 0.024)", // #FFFFFF06 — default card surface
    fillElevated: "rgba(255, 255, 255, 0.04)", // #FFFFFF0A — elevated cards
    fillStrong: "rgba(255, 255, 255, 0.05)", // #FFFFFF0C — stat cards
    border: "rgba(255, 255, 255, 0.063)", // #FFFFFF10 — default glass border
    borderHover: "rgba(255, 255, 255, 0.075)", // #FFFFFF14 — hover state
    borderStrong: "rgba(255, 255, 255, 0.094)", // #FFFFFF18 — emphasized
    accentBorder: "rgba(59, 130, 246, 0.094)", // #3B82F618 — accent glass border
    accentGlow: "rgba(59, 130, 246, 0.094)", // #3B82F618 — subtle blue glow
    backdrop: "56px", // blur radius for glass surfaces
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // SEMANTIC MUTED/GLOW TOKENS (from .pen)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  semantic: {
    successMuted: "rgba(92, 184, 92, 0.1)", // #5CB85C1A
    successGlow: "rgba(92, 184, 92, 0.4)", // #5CB85C66
    warningMuted: "rgba(245, 158, 11, 0.1)", // #F59E0B1A
    warningGlow: "rgba(245, 158, 11, 0.4)", // #F59E0B66
    dangerMuted: "rgba(232, 93, 93, 0.1)", // #E85D5D1A
    dangerGlow: "rgba(232, 93, 93, 0.4)", // #E85D5D66
    infoMuted: "rgba(59, 130, 246, 0.1)", // #3B82F61A
    infoGlow: "rgba(59, 130, 246, 0.4)", // #3B82F666
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // DIVIDER TOKENS (from .pen)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  divider: {
    default: "rgba(255, 255, 255, 0.04)", // #FFFFFF0A
    strong: "rgba(255, 255, 255, 0.08)", // #FFFFFF14
    light: "rgba(255, 255, 255, 0.05)", // #FFFFFF0C — border-light
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // GLOW TOKENS (from .pen)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  glow: {
    cyan: "rgba(96, 165, 250, 0.13)", // #60A5FA22
    purple: "rgba(59, 130, 246, 0.19)", // #3B82F630
    accent: "rgba(59, 130, 246, 0.094)", // #3B82F618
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
export type BlueScale = keyof typeof COLOR_PRIMITIVES.blue;
export type GreenScale = keyof typeof COLOR_PRIMITIVES.green;
export type RedScale = keyof typeof COLOR_PRIMITIVES.red;
export type OrangeScale = keyof typeof COLOR_PRIMITIVES.orange;
export type AmberScale = keyof typeof COLOR_PRIMITIVES.amber;
export type TealScale = keyof typeof COLOR_PRIMITIVES.teal;
export type PurpleScale = keyof typeof COLOR_PRIMITIVES.purple;
