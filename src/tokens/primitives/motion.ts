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
 */

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// DURATION
// Apple scales duration with spatial complexity, not interaction weight
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const DURATION = {
  instant: "0ms",
  micro: "100ms", // tap feedback, toggles
  fast: "200ms", // small UI changes
  DEFAULT: "300ms", // standard transitions
  medium: "350ms", // modals, navigation
  slow: "400ms", // complex reveals
  slower: "500ms", // staggered entry sequences
  // Named durations for specific use cases
  tooltip: "150ms",
  dropdown: "250ms",
  modal: "350ms",
  sheet: "400ms",
  page: "350ms",
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EASING FUNCTIONS
// Apple's curves decelerate more aggressively than Material
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const EASING = {
  // Apple system curves (reverse-engineered from CAMediaTimingFunction)
  appleOut: "cubic-bezier(0, 0, 0.58, 1)", // elements entering — use this most
  appleIn: "cubic-bezier(0.42, 0, 1, 1)", // elements leaving
  appleInOut: "cubic-bezier(0.42, 0, 0.58, 1)", // repositioning

  // Standard easings (kept for compatibility)
  linear: "linear",
  in: "cubic-bezier(0.42, 0, 1, 1)",
  out: "cubic-bezier(0, 0, 0.58, 1)", // matches appleOut
  inOut: "cubic-bezier(0.42, 0, 0.58, 1)",

  // Spring approximations for CSS (single overshoot)
  spring: "cubic-bezier(0.34, 1.56, 0.64, 1)", // subtle bounce
  springGentle: "cubic-bezier(0.22, 1.0, 0.36, 1)", // no overshoot, smooth settle

  // Legacy (avoid using)
  bounce: "cubic-bezier(0.68, -0.55, 0.265, 1.55)",
  elastic: "cubic-bezier(0.175, 0.885, 0.32, 1.275)",
} as const;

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

  // Bouncy — subtle overshoot, use sparingly
  bouncy: { type: "spring", stiffness: 400, damping: 25, mass: 1 },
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

export const DELAY = {
  0: "0ms",
  50: "50ms",
  100: "100ms",
  150: "150ms",
  200: "200ms",
  300: "300ms",
  500: "500ms",
} as const;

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
