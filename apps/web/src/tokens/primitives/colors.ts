/**
 * Raw values for semantic tokens; components should use the semantic roles.
 * Ramps are generated from ../source/color.tokens.json by scripts/build-tokens.mjs.
 * Edit the JSON sources, including scale.tokens.json for overlays.
 *
 * @see ../source/color.tokens.json
 * @see ../generated/colors.ts
 * @see ../semantic/colors.ts
 */

import { GENERATED_RAMPS } from "../generated/colors";
import { GENERATED_SCALES } from "../generated/scales";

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

  semantic: GENERATED_SCALES.colorSemantic,

  divider: GENERATED_SCALES.colorDivider,

  glow: GENERATED_SCALES.colorGlow,

  special: GENERATED_SCALES.colorSpecial,
} as const;
