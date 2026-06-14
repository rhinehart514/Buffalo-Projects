/**
 * Primitive Motion Tokens
 *
 * Apple-inspired motion design
 * - Longer durations that scale with spatial complexity
 * - Aggressive deceleration (easeOut)
 * - Spring physics for gesture-driven interactions
 *
 * @see https://developer.apple.com/design/human-interface-guidelines/motion
 * @see WWDC18 "Designing Fluid Interfaces"
 *
 * DURATION / EASING / DELAY are GENERATED from src/tokens/source/scale.tokens.json
 * (`pnpm tokens:build`) and shared with tailwind.config.ts — one motion
 * vocabulary, nothing hardcoded twice. The composite SPRING / MOTION /
 * TRANSITION / KEYFRAMES objects below stay hand-authored and consume them.
 */

import { GENERATED_SCALES } from "../generated/scales";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// DURATION — Apple scales duration with spatial complexity, not weight.
// Interactive motion lives in the 150–350ms band.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const DURATION = GENERATED_SCALES.duration;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EASING — Apple curves decelerate more aggressively than Material.
// No bounce by default; springs settle without overshoot.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const EASING = GENERATED_SCALES.easing;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// FRAMER MOTION SPRING CONFIGS
// Matches SwiftUI spring() defaults
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const SPRING = {
  // Default spring — no bounce, settles cleanly (most UI)
  default: { type: "spring", stiffness: 300, damping: 30, mass: 1 },

  // Gentle spring — slower, more graceful
  gentle: { type: "spring", stiffness: 200, damping: 25, mass: 1 },

  // Snappy spring — for interactive/gesture-driven (swipe dismiss)
  snappy: { type: "spring", stiffness: 400, damping: 35, mass: 0.8 },

  // Success emphasis without overshoot.
  bouncy: { type: "spring", stiffness: 360, damping: 34, mass: 1 },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// FRAMER MOTION TRANSITION PRESETS
// Complete transition configs for common patterns
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const MOTION = {
  // Page/section entry — fade + slide up
  pageEnter: {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.35, ease: [0, 0, 0.58, 1] },
  },

  // Card/element entry — subtle fade + scale
  cardEnter: {
    initial: { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.3, ease: [0, 0, 0.58, 1] },
  },

  // Modal/sheet entry
  modalEnter: {
    initial: { opacity: 0, scale: 0.96, y: 8 },
    animate: { opacity: 1, scale: 1, y: 0 },
    transition: { duration: 0.35, ease: [0, 0, 0.58, 1] },
  },

  // Modal/sheet exit
  modalExit: {
    exit: { opacity: 0, scale: 0.96, y: 8 },
    transition: { duration: 0.2, ease: [0.42, 0, 1, 1] },
  },

  // Stagger children
  staggerContainer: {
    animate: { transition: { staggerChildren: 0.05 } },
  },

  // Stagger child item
  staggerItem: {
    initial: { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.3, ease: [0, 0, 0.58, 1] },
  },

  // Micro interaction (button press, toggle)
  micro: {
    transition: { duration: 0.1, ease: [0, 0, 0.58, 1] },
  },

  // Hover state
  hover: {
    transition: { duration: 0.2, ease: [0, 0, 0.58, 1] },
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TRANSITION PRESETS (CSS)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const TRANSITION = {
  // All properties
  all: {
    fast: `all ${DURATION.fast} ${EASING.appleOut}`,
    DEFAULT: `all ${DURATION.DEFAULT} ${EASING.appleOut}`,
    slow: `all ${DURATION.slow} ${EASING.appleOut}`,
  },

  // Colors
  colors: {
    fast: `color ${DURATION.fast} ${EASING.appleOut}, background-color ${DURATION.fast} ${EASING.appleOut}, border-color ${DURATION.fast} ${EASING.appleOut}`,
    DEFAULT: `color ${DURATION.DEFAULT} ${EASING.appleOut}, background-color ${DURATION.DEFAULT} ${EASING.appleOut}, border-color ${DURATION.DEFAULT} ${EASING.appleOut}`,
    slow: `color ${DURATION.slow} ${EASING.appleOut}, background-color ${DURATION.slow} ${EASING.appleOut}, border-color ${DURATION.slow} ${EASING.appleOut}`,
  },

  // Opacity
  opacity: {
    fast: `opacity ${DURATION.fast} ${EASING.appleOut}`,
    DEFAULT: `opacity ${DURATION.DEFAULT} ${EASING.appleOut}`,
    slow: `opacity ${DURATION.slow} ${EASING.appleOut}`,
  },

  // Transform
  transform: {
    fast: `transform ${DURATION.fast} ${EASING.appleOut}`,
    DEFAULT: `transform ${DURATION.DEFAULT} ${EASING.appleOut}`,
    slow: `transform ${DURATION.slow} ${EASING.appleOut}`,
    spring: `transform ${DURATION.DEFAULT} ${EASING.spring}`,
  },

  // Shadow
  shadow: {
    fast: `box-shadow ${DURATION.fast} ${EASING.appleOut}`,
    DEFAULT: `box-shadow ${DURATION.DEFAULT} ${EASING.appleOut}`,
    slow: `box-shadow ${DURATION.slow} ${EASING.appleOut}`,
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ANIMATION DELAYS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const DELAY = GENERATED_SCALES.delay;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// KEYFRAME DEFINITIONS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const KEYFRAMES = {
  fadeIn: {
    from: { opacity: 0 },
    to: { opacity: 1 },
  },
  fadeOut: {
    from: { opacity: 1 },
    to: { opacity: 0 },
  },
  slideInUp: {
    from: { transform: "translateY(20px)", opacity: 0 },
    to: { transform: "translateY(0)", opacity: 1 },
  },
  slideInDown: {
    from: { transform: "translateY(-20px)", opacity: 0 },
    to: { transform: "translateY(0)", opacity: 1 },
  },
  scaleIn: {
    from: { transform: "scale(0.96)", opacity: 0 },
    to: { transform: "scale(1)", opacity: 1 },
  },
  scaleOut: {
    from: { transform: "scale(1)", opacity: 1 },
    to: { transform: "scale(0.96)", opacity: 0 },
  },
  accordionDown: {
    from: { height: 0 },
    to: { height: "var(--radix-accordion-content-height)" },
  },
  accordionUp: {
    from: { height: "var(--radix-accordion-content-height)" },
    to: { height: 0 },
  },
  spin: {
    from: { transform: "rotate(0deg)" },
    to: { transform: "rotate(360deg)" },
  },
  pulse: {
    "0%, 100%": { opacity: 1 },
    "50%": { opacity: 0.5 },
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPE EXPORTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type Duration = keyof typeof DURATION;
export type Easing = keyof typeof EASING;
export type Spring = keyof typeof SPRING;
export type MotionPreset = keyof typeof MOTION;
export type TransitionSpeed = "fast" | "DEFAULT" | "slow";
export type Delay = keyof typeof DELAY;
export type KeyframeName = keyof typeof KEYFRAMES;
