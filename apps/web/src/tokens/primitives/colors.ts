/**
 * Buffalo Projects - Primitive Color Tokens
 *
 * Raw color values - DO NOT use directly in components.
 * These are the foundation for semantic tokens.
 *
 * Product identity: evidence workspace with restrained neutral ink.
 *
 * The color RAMPS (neutral, blue, status) are GENERATED from the design-token
 * source of truth at `src/tokens/source/color.tokens.json` and compiled by
 * `scripts/build-tokens.mjs` (run `pnpm tokens:build`). The neutral ramp is
 * authored in OKLCH so its lightness steps are perceptually even and carry the
 * 220 cool-paper tint; never hand-edit ramp hex here — edit the JSON source.
 *
 * The translucent material / divider / glow groups below are derived overlays
 * (alpha over neutral or blue) and remain hand-authored.
 *
 * @see ../source/color.tokens.json for the ramp source of truth
 * @see ../generated/colors.ts for the compiled ramps
 * @see semantic/colors.ts for component-specific color mappings
 */

import { GENERATED_RAMPS } from "../generated/colors";

export const COLOR_PRIMITIVES = {
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // GENERATED RAMPS (source: color.tokens.json)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  // Cool-paper neutral. canvas neutral[0], surface neutral[50], elevated
  // neutral[150]. Even OKLCH L steps; 400 = quaternary/disabled, 500 =
  // tertiary (distinct — the old 400==500 dead step is fixed).
  neutral: GENERATED_RAMPS.neutral,

  // The single chromatic accent (brand #2F73F0). live / active / done /
  // focus. blue[400] is lifted for legibility on near-black surfaces.
  blue: GENERATED_RAMPS.blue,

  // RETIRED as an accent (2026-05-29). Not wired into any semantic token.
  // Use `blue` for live/active/done. Kept only so a stray reference doesn't
  // crash. Safe to delete once nothing imports it.
  green: GENERATED_RAMPS.green,
  // Alias for backwards compatibility (identical to `green`).
  emerald: GENERATED_RAMPS.green,

  // Error — desaturated brick red. Real status only.
  red: GENERATED_RAMPS.red,

  // Legacy warning alt. Prefer `amber`.
  orange: GENERATED_RAMPS.orange,

  // Warning — muted repair amber. Real status only.
  amber: GENERATED_RAMPS.amber,

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // TRANSLUCENT MATERIAL TOKENS (hand-authored overlays)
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
  // MATERIAL — opaque-relocated translucents. Floating chrome ONLY
  // (owner toolbar, auth pill); never on content surfaces. Holds the
  // former neutral[150] translucent value freed when 150 became opaque.
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  material: {
    elevated: "rgba(31, 31, 31, 0.4)", // #1f1f1f66 — translucent elevated (chrome only)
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
