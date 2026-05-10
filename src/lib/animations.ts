/**
 * Apple-Inspired Motion System
 *
 * Based on Apple HIG, WWDC "Designing Fluid Interfaces", and SwiftUI defaults.
 * Key principles:
 * - Duration scales with spatial complexity
 * - Aggressive deceleration (easeOut) for entering elements
 * - No bounce by default — reserve for gesture-driven interactions
 * - Motion communicates spatial relationships, not decoration
 */

import type { Transition, Variants } from "framer-motion";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// APPLE EASING CURVES
// Reverse-engineered from CAMediaTimingFunction
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const EASE = {
  // Apple's easeOut — aggressive deceleration, use for entering elements
  out: [0, 0, 0.58, 1] as const,

  // Apple's easeIn — use for elements leaving
  in: [0.42, 0, 1, 1] as const,

  // Apple's easeInOut — use for repositioning
  inOut: [0.42, 0, 0.58, 1] as const,

  // Gentle settle — no overshoot, smooth arrival
  gentle: [0.22, 1, 0.36, 1] as const,

  // Single-bounce spring approximation (use sparingly)
  spring: [0.34, 1.56, 0.64, 1] as const,
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SPRING PHYSICS
// Matches SwiftUI spring() defaults — no bounce, settles cleanly
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const SPRING = {
  // Default — matches SwiftUI response: 0.55, dampingFraction: 0.825
  default: {
    type: "spring" as const,
    stiffness: 300,
    damping: 30,
    mass: 1,
  },

  // Gentle — slower, more graceful (longer content)
  gentle: {
    type: "spring" as const,
    stiffness: 200,
    damping: 26,
    mass: 1,
  },

  // Snappy — for interactive/gesture-driven (swipe dismiss)
  snappy: {
    type: "spring" as const,
    stiffness: 400,
    damping: 35,
    mass: 0.8,
  },

  // Bouncy — subtle overshoot, use sparingly for success states
  bouncy: {
    type: "spring" as const,
    stiffness: 400,
    damping: 22,
    mass: 1,
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TRANSITIONS
// Pre-configured transition objects with Apple timing
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Primary page/section transition — 350ms, Apple easeOut
export const butterTransition: Transition = {
  duration: 0.35,
  ease: EASE.out,
};

// Card/element entrance — 300ms
export const cardTransition: Transition = {
  duration: 0.3,
  ease: EASE.out,
};

// Modal entrance — 350ms
export const modalTransition: Transition = {
  duration: 0.35,
  ease: EASE.out,
};

// Modal exit — faster, easeIn
export const modalExitTransition: Transition = {
  duration: 0.2,
  ease: EASE.in,
};

// Micro interactions — 100-150ms
export const microTransition: Transition = {
  duration: 0.15,
  ease: EASE.out,
};

// Hover states — 200ms
export const hoverTransition: Transition = {
  duration: 0.2,
  ease: EASE.out,
};

// Spring-based (for gesture-driven)
export const springTransition: Transition = SPRING.default;

// Quick spring (interactive elements)
export const snapTransition: Transition = SPRING.snappy;

// Legacy alias
export const smoothTransition: Transition = butterTransition;
export const quickTransition: Transition = microTransition;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ANIMATION VARIANTS
// Reusable motion patterns with Apple-style values
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const fadeIn: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
};

export const slideUp: Variants = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -20 },
};

export const slideDown: Variants = {
  initial: { opacity: 0, y: -20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 20 },
};

export const scaleIn: Variants = {
  initial: { opacity: 0, scale: 0.96 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.96 },
};

export const blurIn: Variants = {
  initial: { opacity: 0, filter: "blur(8px)" },
  animate: { opacity: 1, filter: "blur(0px)" },
  exit: { opacity: 0, filter: "blur(8px)" },
};

export const staggerContainer: Variants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0,
    },
  },
};

export const workspaceStagger: Variants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.1,
    },
  },
};

export const staggerItem: Variants = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
};

// Aliases with hidden/show state names for whileInView patterns
export const staggerContainerInView: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0,
    },
  },
};

export const staggerItemInView: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.35,
      ease: EASE.out,
    },
  },
};

export const numberFlip: Variants = {
  initial: { y: 12, opacity: 0 },
  animate: {
    y: 0,
    opacity: 1,
    transition: { duration: 0.35, ease: EASE.out },
  },
  exit: {
    y: -12,
    opacity: 0,
    transition: { duration: 0.25, ease: EASE.in },
  },
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// HOVER ANIMATIONS
// Subtle, refined interactions
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const liftHover = {
  whileHover: { y: -2, transition: hoverTransition },
  whileTap: { y: 0, scale: 0.98, transition: microTransition },
};

export const scaleHover = {
  whileHover: { scale: 1.03, transition: hoverTransition },
  whileTap: { scale: 0.97, transition: microTransition },
};

export const glowHover = {
  whileHover: {
    boxShadow: "0 0 24px hsl(var(--glass-border-hover))",
    transition: hoverTransition,
  },
};

export const magneticHover = {
  whileHover: { scale: 1.02, transition: SPRING.snappy },
  whileTap: { scale: 0.98, transition: SPRING.snappy },
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// LOADING ANIMATIONS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const pulse: Variants = {
  animate: {
    opacity: [0.5, 1, 0.5],
    transition: {
      duration: 2,
      repeat: Infinity,
      ease: "easeInOut",
    },
  },
};

export const shimmer: Variants = {
  animate: {
    backgroundPosition: ["200% 0", "-200% 0"],
    transition: {
      duration: 2,
      repeat: Infinity,
      ease: "linear",
    },
  },
};

export const spin: Variants = {
  animate: {
    rotate: 360,
    transition: {
      duration: 1,
      repeat: Infinity,
      ease: "linear",
    },
  },
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SUCCESS ANIMATIONS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const bounceIn: Variants = {
  initial: { scale: 0, opacity: 0 },
  animate: {
    scale: 1,
    opacity: 1,
    transition: SPRING.bouncy,
  },
};

export const pop: Variants = {
  initial: { scale: 0.9, opacity: 0 },
  animate: {
    scale: 1,
    opacity: 1,
    transition: SPRING.default,
  },
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PRESETS
// Common animation combinations ready to spread
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const pageEntrance = {
  variants: slideUp,
  transition: butterTransition,
  initial: "initial",
  animate: "animate",
};

export const cardEntrance = {
  variants: slideUp,
  transition: cardTransition,
  initial: "initial",
  animate: "animate",
  whileInView: "animate",
  viewport: { once: true, margin: "-100px" },
};

export const buttonInteraction = {
  whileHover: { scale: 1.02 },
  whileTap: { scale: 0.98 },
  transition: microTransition,
};

export const modalEntrance = {
  variants: scaleIn,
  transition: modalTransition,
  initial: "initial",
  animate: "animate",
  exit: "exit",
};

export const dropdownEntrance = {
  variants: slideDown,
  transition: cardTransition,
  initial: "initial",
  animate: "animate",
  exit: "exit",
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// UTILITY FUNCTIONS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const getStaggerDelay = (index: number, baseDelay = 0.06) => ({
  transition: {
    delay: index * baseDelay,
    duration: 0.35,
    ease: EASE.out,
  },
});

export const createSpring = (
  stiffness: number,
  damping: number,
  mass = 1,
): Transition => ({
  type: "spring",
  stiffness,
  damping,
  mass,
});

export const createEase = (
  duration: number,
  ease: readonly number[],
): Transition => ({
  duration,
  ease: ease as unknown as Transition["ease"],
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CONSOLIDATED EXPORT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const ANIMATIONS = {
  spring: SPRING,
  ease: EASE,

  variants: {
    fadeIn,
    slideUp,
    slideDown,
    scaleIn,
    blurIn,
    staggerContainer,
    staggerContainerInView,
    staggerItem,
    staggerItemInView,
    workspaceStagger,
    numberFlip,
    pulse,
    shimmer,
    spin,
    bounceIn,
    pop,
  },

  transition: {
    butter: butterTransition,
    card: cardTransition,
    modal: modalTransition,
    modalExit: modalExitTransition,
    micro: microTransition,
    hover: hoverTransition,
    spring: springTransition,
    snap: snapTransition,
  },

  hover: {
    lift: liftHover,
    scale: scaleHover,
    glow: glowHover,
    magnetic: magneticHover,
  },

  presets: {
    page: pageEntrance,
    card: cardEntrance,
    button: buttonInteraction,
    modal: modalEntrance,
    dropdown: dropdownEntrance,
  },

  utils: {
    getStaggerDelay,
    createSpring,
    createEase,
  },
} as const;
