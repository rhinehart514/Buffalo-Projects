/**
 * Design System v2 - Token Exports
 * "Effortless Premium"
 *
 * Single import point for all design tokens.
 *
 * @example
 * import { colors, typography, spacing, motion } from '@/design-system/tokens'
 */

// Colors
export {
  colors,
  backgrounds,
  text,
  accents,
  borders,
  overlays,
  statusDots,
} from "./colors";
export type {
  BackgroundColors,
  TextColors,
  AccentColors,
  BorderColors,
  OverlayColors,
  StatusColors,
} from "./colors";

// Typography
export {
  typography,
  fontFamily,
  fontWeight,
  typeScale,
  textStyles,
} from "./typography";
export type { TypeScale, TextStyles } from "./typography";

// Spacing
export {
  spacing,
  space,
  spaceNumeric,
  layout,
  componentSpacing,
  radius,
  zIndex,
} from "./spacing";
export type { Space, Layout, Radius, ZIndex } from "./spacing";

// Motion
export {
  motion,
  duration,
  durationSeconds,
  easing,
  easingCSS,
  spring,
  recipes,
  cssTransitions,
} from "./motion";
export type { Duration, Easing, Spring, Recipes } from "./motion";
