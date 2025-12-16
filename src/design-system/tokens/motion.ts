/**
 * Design System v2 - Motion Tokens
 * "Effortless Premium" - Fast, purposeful, alive
 *
 * Motion Philosophy:
 * - Animation should say "look what YOU made" not "look at our cool UI"
 * - If you notice it's slow, it's too slow
 * - Spring for interactions, ease-out for reveals
 * - No animation > bad animation
 */

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// DURATION TOKENS (milliseconds)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const duration = {
  /** No animation */
  instant: 0,
  /** Hover states */
  micro: 100,
  /** Button press, small interactions */
  fast: 150,
  /** Default transitions */
  standard: 200,
  /** Content reveals */
  smooth: 250,
  /** Deliberate movements */
  slow: 350,
  /** Page transitions, celebrations */
  dramatic: 500,
} as const;

// In seconds (for Framer Motion)
export const durationSeconds = {
  instant: 0,
  micro: 0.1,
  fast: 0.15,
  standard: 0.2,
  smooth: 0.25,
  slow: 0.35,
  dramatic: 0.5,
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EASING FUNCTIONS (cubic-bezier)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const easing = {
  /** Default - fast start, gentle end (ease-out-expo) */
  default: [0.16, 1, 0.3, 1] as const,

  /** Slight overshoot - for springs */
  spring: [0.34, 1.56, 0.64, 1] as const,

  /** Content appearing */
  enter: [0, 0, 0.2, 1] as const,

  /** Content leaving */
  exit: [0.4, 0, 1, 1] as const,

  /** Linear */
  linear: [0, 0, 1, 1] as const,
} as const;

// CSS string versions
export const easingCSS = {
  default: "cubic-bezier(0.16, 1, 0.3, 1)",
  spring: "cubic-bezier(0.34, 1.56, 0.64, 1)",
  enter: "cubic-bezier(0, 0, 0.2, 1)",
  exit: "cubic-bezier(0.4, 0, 1, 1)",
  linear: "linear",
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SPRING PHYSICS
// The "Buffalo Bounce" - used for interactive elements
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const spring = {
  /** Default for buttons, cards */
  default: {
    type: "spring" as const,
    stiffness: 400,
    damping: 25,
    mass: 0.8,
  },

  /** Gentle for larger elements */
  gentle: {
    type: "spring" as const,
    stiffness: 200,
    damping: 20,
    mass: 1,
  },

  /** Snappy for small elements */
  snappy: {
    type: "spring" as const,
    stiffness: 500,
    damping: 30,
    mass: 0.5,
  },

  /** Bouncy for celebrations */
  bouncy: {
    type: "spring" as const,
    stiffness: 300,
    damping: 15,
    mass: 0.8,
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ANIMATION RECIPES
// Pre-composed animations for common use cases
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const recipes = {
  /** Button press - feels solid */
  buttonPress: {
    whileTap: { scale: 0.97 },
    transition: { duration: durationSeconds.micro },
  },

  /** Button hover - subtle lift */
  buttonHover: {
    whileHover: { y: -1 },
    transition: { duration: durationSeconds.fast },
  },

  /** Card hover - gentle lift */
  cardHover: {
    whileHover: {
      y: -2,
      transition: { duration: durationSeconds.standard, ease: easing.default },
    },
  },

  /** Fade in */
  fadeIn: {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: durationSeconds.standard },
  },

  /** Fade in with slide up */
  fadeInUp: {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -10 },
    transition: { duration: durationSeconds.smooth, ease: easing.default },
  },

  /** Content reveal on scroll */
  scrollReveal: {
    initial: { opacity: 0, y: 20 },
    whileInView: {
      opacity: 1,
      y: 0,
      transition: { duration: durationSeconds.smooth, ease: easing.default },
    },
    viewport: { once: true, margin: "-50px" },
  },

  /** Stagger container */
  staggerContainer: {
    animate: {
      transition: {
        staggerChildren: 0.05,
        delayChildren: 0.1,
      },
    },
  },

  /** Stagger child */
  staggerChild: {
    initial: { opacity: 0, y: 10 },
    animate: {
      opacity: 1,
      y: 0,
      transition: { duration: durationSeconds.smooth, ease: easing.default },
    },
  },

  /** Modal backdrop */
  modalBackdrop: {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: durationSeconds.standard },
  },

  /** Modal content */
  modalContent: {
    initial: { opacity: 0, scale: 0.95, y: 10 },
    animate: {
      opacity: 1,
      scale: 1,
      y: 0,
      transition: { duration: durationSeconds.smooth, ease: easing.default },
    },
    exit: {
      opacity: 0,
      scale: 0.95,
      transition: { duration: durationSeconds.fast, ease: easing.exit },
    },
  },

  /** Success checkmark */
  successCheck: {
    initial: { scale: 0, rotate: -180 },
    animate: {
      scale: 1,
      rotate: 0,
      transition: spring.bouncy,
    },
  },

  /** Scale in */
  scaleIn: {
    initial: { opacity: 0, scale: 0.95 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.95 },
    transition: { duration: durationSeconds.standard, ease: easing.default },
  },

  /** Slide in from right */
  slideInRight: {
    initial: { opacity: 0, x: 20 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -20 },
    transition: { duration: durationSeconds.smooth, ease: easing.default },
  },

  /** Slide in from left */
  slideInLeft: {
    initial: { opacity: 0, x: -20 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: 20 },
    transition: { duration: durationSeconds.smooth, ease: easing.default },
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CSS TRANSITIONS
// For use in Tailwind/CSS-in-JS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const cssTransitions = {
  /** Default transition */
  default: `all ${duration.standard}ms ${easingCSS.default}`,
  /** Fast transition */
  fast: `all ${duration.fast}ms ${easingCSS.default}`,
  /** Color transition */
  color: `color ${duration.fast}ms ${easingCSS.default}, background-color ${duration.fast}ms ${easingCSS.default}`,
  /** Transform transition */
  transform: `transform ${duration.standard}ms ${easingCSS.default}`,
  /** Opacity transition */
  opacity: `opacity ${duration.standard}ms ${easingCSS.default}`,
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// COMBINED EXPORT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const motion = {
  duration,
  durationSeconds,
  easing,
  easingCSS,
  spring,
  recipes,
  cssTransitions,
} as const;

// Type exports
export type Duration = typeof duration;
export type Easing = typeof easing;
export type Spring = typeof spring;
export type Recipes = typeof recipes;
