/**
 * Raw values for semantic tokens; components should use the semantic roles.
 * Ramps are generated from ../source/color.tokens.json by scripts/build-tokens.mjs.
 * Edit the JSON source, not the generated ramp values. Overlays remain authored here.
 *
 * @see ../source/color.tokens.json
 * @see ../generated/colors.ts
 * @see ../semantic/colors.ts
 */

import { GENERATED_RAMPS } from "../generated/colors";

export const COLOR_PRIMITIVES = {

  // Even OKLCH lightness steps keep disabled and tertiary text distinct.
  neutral: GENERATED_RAMPS.neutral,

  // The single chromatic accent (clear Buffalo blue #51ABF6). live / active / done /
  // focus. blue[400] is lifted for legibility on near-black surfaces.
  blue: GENERATED_RAMPS.blue,

  // Public Open Cohort editorial register. Deliberately separate from the
  // dark workspace palette rather than stretching one theme across both jobs.
  editorial: GENERATED_RAMPS.editorial,

  // Error — desaturated brick red. Real status only.
  red: GENERATED_RAMPS.red,

  // Warning — muted repair amber. Real status only.
  amber: GENERATED_RAMPS.amber,

  semantic: {
    successMuted: "rgba(81, 171, 246, 0.1)",
    successGlow: "rgba(81, 171, 246, 0.4)",
    warningMuted: "rgba(217, 145, 38, 0.1)",
    warningGlow: "rgba(217, 145, 38, 0.4)",
    dangerMuted: "rgba(199, 96, 96, 0.1)",
    dangerGlow: "rgba(199, 96, 96, 0.4)",
    infoMuted: "rgba(255, 255, 255, 0.08)",
    infoGlow: "rgba(255, 255, 255, 0.2)",
  },

  divider: {
    default: "rgba(255, 255, 255, 0.04)",
    strong: "rgba(255, 255, 255, 0.08)",
    light: "rgba(255, 255, 255, 0.05)", // #FFFFFF0C — border-light
  },

  glow: {
    neutral: "rgba(255, 255, 255, 0.08)",
    muted: "rgba(255, 255, 255, 0.06)",
    accent: "rgba(255, 255, 255, 0.08)",
  },

  special: {
    transparent: "transparent",
    current: "currentColor",
    inherit: "inherit",
  },
} as const;
