/**
 * The "Settle" motion language — authored, not borrowed.
 *
 * Identity: motion decelerates and arrives. Zero overshoot, calm precision.
 * Every movement marks a *real* state change and then comes to rest, like
 * telemetry resolving into place. No bounce, no breathing, no looping. The
 * only liveliness is `emphasize`, reserved for genuine success, used rarely.
 *
 * The vocabulary is five intent-named tokens — `enter`, `exit`, `move`,
 * `settle`, `emphasize` — named by *what they mean*, so meaning is enforced
 * and the shape (fade / slide / blur / flip) is an implementation detail.
 * Each ships a `prefers-reduced-motion` path (opacity-only or instant).
 *
 * See STACK.md §4 ("The interaction language") and DESIGN.md ("Icons And
 * Motion"). Older shape-named variants and the decorative hover/bounce set
 * are kept below as thin DEPRECATED back-compat aliases that map onto the
 * calm equivalents; new code should reach for the five intent tokens.
 */

import type { Transition, Variants } from "framer-motion";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EASING CURVES
// Settle: enter decelerates hard, exit accelerates away, move is symmetric.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const EASE = {
  // easeOut — aggressive deceleration. Entering elements arrive and rest.
  out: [0, 0, 0.58, 1] as const,

  // easeIn — elements leaving; accelerate away, no travel back.
  in: [0.42, 0, 1, 1] as const,

  // easeInOut — repositioning / reflow / view-transition + list reorder.
  inOut: [0.42, 0, 0.58, 1] as const,

  // Gentle settle — no overshoot, smooth arrival (longer content, reveals).
  gentle: [0.22, 1, 0.36, 1] as const,

  // DEPRECATED. Single-bounce cubic kept only for the /design curve gallery.
  // Do NOT use in live UI — overshoot is quarantined to `emphasize` (SPRING.bouncy).
  spring: [0.34, 1.56, 0.64, 1] as const,
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SPRING PHYSICS
// `default`/`gentle`/`snappy` settle cleanly (no overshoot). Exactly one
// bouncy spring exists — `bouncy` — quarantined for `emphasize` only.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const SPRING = {
  // Default — settles cleanly, no bounce.
  default: {
    type: "spring" as const,
    stiffness: 300,
    damping: 30,
    mass: 1,
  },

  // Gentle — slower, more graceful (longer content).
  gentle: {
    type: "spring" as const,
    stiffness: 200,
    damping: 26,
    mass: 1,
  },

  // Snappy — the one designed gesture exception: swipe-to-dismiss (STACK §0).
  // Settles, no overshoot.
  snappy: {
    type: "spring" as const,
    stiffness: 400,
    damping: 35,
    mass: 0.8,
  },

  // Bouncy — THE quarantined overshoot. Reserved exclusively for `emphasize`
  // (true success only). Do not reach for this directly elsewhere.
  bouncy: {
    type: "spring" as const,
    stiffness: 400,
    damping: 22,
    mass: 1,
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// DURATIONS (seconds) — one place for the Settle timing scale.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const DURATION = {
  micro: 0.15, // press / focus / quiet micro-interaction
  enter: 0.32, // content arriving
  exit: 0.2, // content leaving — faster than enter
  move: 0.3, // reposition / reflow
  settle: 0.42, // a value landing, decelerating to rest
} as const;

// Small travel distances (px) — motion is felt, not flung.
const TRAVEL = {
  enter: 12,
  settle: 10,
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// THE FIVE INTENT TOKENS — the authored "Settle" API.
//
// Each token exposes:
//   .transition       — the framer Transition for the full-motion path
//   .variants         — initial / animate / exit Variants
//   .reduced          — the prefers-reduced-motion Variants (opacity / instant)
//   .resolve(reduced) — pick .variants or .reduced for a given RM boolean
// Spread `.variants` onto a motion element, or call `.resolve(prefersReduced)`.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

type IntentToken = {
  transition: Transition;
  variants: Variants;
  reduced: Variants;
  resolve: (prefersReduced: boolean) => Variants;
};

const withResolve = (
  transition: Transition,
  variants: Variants,
  reduced: Variants,
): IntentToken => ({
  transition,
  variants,
  reduced,
  resolve: (prefersReduced: boolean) => (prefersReduced ? reduced : variants),
});

// enter — content arrives: fast-in, hard decelerate, small travel + blur-in, rest.
const enterTransition: Transition = {
  duration: DURATION.enter,
  ease: EASE.out,
};
export const enter: IntentToken = withResolve(
  enterTransition,
  {
    initial: { opacity: 0, y: TRAVEL.enter, filter: "blur(8px)" },
    animate: {
      opacity: 1,
      y: 0,
      filter: "blur(0px)",
      transition: enterTransition,
    },
    exit: {
      opacity: 0,
      y: -TRAVEL.enter,
      filter: "blur(8px)",
      transition: { duration: DURATION.exit, ease: EASE.in },
    },
  },
  {
    initial: { opacity: 0 },
    animate: { opacity: 1, transition: { duration: DURATION.enter } },
    exit: { opacity: 0, transition: { duration: DURATION.exit } },
  },
);

// exit — content leaves: easeIn, faster than enter, no travel back.
const exitTransition: Transition = { duration: DURATION.exit, ease: EASE.in };
export const exit: IntentToken = withResolve(
  exitTransition,
  {
    initial: { opacity: 1 },
    animate: { opacity: 1 },
    exit: { opacity: 0, y: -TRAVEL.enter, transition: exitTransition },
  },
  {
    initial: { opacity: 1 },
    animate: { opacity: 1 },
    exit: { opacity: 0, transition: { duration: DURATION.exit } },
  },
);

// move — reposition / reflow: easeInOut, the view-transition + list-reorder curve.
const moveTransition: Transition = {
  duration: DURATION.move,
  ease: EASE.inOut,
};
export const move: IntentToken = withResolve(
  moveTransition,
  {
    initial: { opacity: 0, y: TRAVEL.settle },
    animate: { opacity: 1, y: 0, transition: moveTransition },
    exit: { opacity: 0, transition: moveTransition },
  },
  {
    initial: { opacity: 0 },
    animate: { opacity: 1, transition: { duration: DURATION.move } },
    exit: { opacity: 0, transition: { duration: DURATION.move } },
  },
);

// settle — a value lands: number-flip straight to the TRUE value (never count-up),
// decelerate to rest. Drive the displayed text to its real value, then mount.
const settleTransition: Transition = {
  duration: DURATION.settle,
  ease: EASE.gentle,
};
export const settle: IntentToken = withResolve(
  settleTransition,
  {
    initial: { y: TRAVEL.settle, opacity: 0 },
    animate: { y: 0, opacity: 1, transition: settleTransition },
    exit: {
      y: -TRAVEL.settle,
      opacity: 0,
      transition: { duration: DURATION.exit, ease: EASE.in },
    },
  },
  {
    initial: { opacity: 0 },
    animate: { opacity: 1, transition: { duration: DURATION.settle } },
    exit: { opacity: 0, transition: { duration: DURATION.exit } },
  },
);

// emphasize — TRUE SUCCESS ONLY. The single quarantined bouncy spring. Rare.
export const emphasize: IntentToken = withResolve(
  SPRING.bouncy,
  {
    initial: { scale: 0.9, opacity: 0 },
    animate: { scale: 1, opacity: 1, transition: SPRING.bouncy },
    exit: {
      scale: 0.96,
      opacity: 0,
      transition: { duration: DURATION.exit, ease: EASE.in },
    },
  },
  {
    initial: { opacity: 0 },
    animate: { opacity: 1, transition: { duration: DURATION.enter } },
    exit: { opacity: 0, transition: { duration: DURATION.exit } },
  },
);

/** All five intent tokens, keyed by intent. */
export const MOTION = { enter, exit, move, settle, emphasize } as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TRANSITIONS — named transition objects (kept; mapped onto Settle timing).
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Primary page/section transition — easeOut, decelerate to rest.
export const butterTransition: Transition = {
  duration: DURATION.enter,
  ease: EASE.out,
};

// Card/element entrance.
export const cardTransition: Transition = enterTransition;

// Modal entrance.
export const modalTransition: Transition = enterTransition;

// Modal exit — faster, easeIn.
export const modalExitTransition: Transition = exitTransition;

// Micro interactions — quiet and quick.
export const microTransition: Transition = {
  duration: DURATION.micro,
  ease: EASE.out,
};

// Hover states.
export const hoverTransition: Transition = {
  duration: 0.2,
  ease: EASE.out,
};

// Spring-based (settles cleanly).
export const springTransition: Transition = SPRING.default;

// Snappy spring — the swipe-to-dismiss gesture exception only.
export const snapTransition: Transition = SPRING.snappy;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SHAPE-NAMED VARIANTS — DEPRECATED. Prefer the five intent tokens.
// Kept as calm aliases so existing imports keep typechecking.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/** @deprecated use `exit`/`enter` — opacity-only fade. */
export const fadeIn: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
};

/** @deprecated use `enter`. */
export const slideUp: Variants = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -20 },
};

/** @deprecated use `enter`. */
export const slideDown: Variants = {
  initial: { opacity: 0, y: -20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 20 },
};

/** @deprecated use `enter` (blur-in is built in). */
export const scaleIn: Variants = {
  initial: { opacity: 0, scale: 0.96 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.96 },
};

/** @deprecated use `enter` (carries the blur-in). */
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

// Aliases with hidden/show state names for whileInView patterns.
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
      duration: DURATION.enter,
      ease: EASE.out,
    },
  },
};

/** @deprecated use `settle` — number-flip straight to the true value. */
export const numberFlip: Variants = settle.variants;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// HOVER — DEPRECATED & NEUTERED.
// The decorative scale/lift/glow/magnetic set is removed from the doctrine.
// These remain as opacity/no-op back-compat aliases so old imports compile;
// they no longer scale, lift, glow, or magnetize. Press feedback is a quiet
// opacity dip only.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/** Quiet press feedback — opacity dip, no scale. */
const calmPress = {
  whileTap: { opacity: 0.85, transition: microTransition },
} as const;

/** @deprecated removed by the Settle cleanup ledger. Calm press only. */
export const liftHover = calmPress;
/** @deprecated removed by the Settle cleanup ledger. Calm press only. */
export const scaleHover = calmPress;
/** @deprecated removed by the Settle cleanup ledger. No-op. */
export const glowHover = {} as const;
/** @deprecated removed by the Settle cleanup ledger. Calm press only. */
export const magneticHover = calmPress;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// LOADING — `spin` for genuine blocking work only. `shimmer` = single sweep.
// `pulse` removed (no looping affordances — DESIGN.md).
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Single sweep — does NOT repeat. Mark a load resolving once, then rest.
export const shimmer: Variants = {
  initial: { backgroundPosition: "200% 0" },
  animate: {
    backgroundPosition: "-200% 0",
    transition: {
      duration: 1.1,
      ease: "linear",
    },
  },
};

// Spin — genuine, deterministic loading only.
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

/**
 * @deprecated `pulse` is removed by the Settle cleanup ledger (no looping
 * affordances — DESIGN.md). Aliased to a static, single opacity arrival so
 * stale imports compile; it does not loop.
 */
export const pulse: Variants = {
  initial: { opacity: 0.6 },
  animate: { opacity: 1, transition: { duration: DURATION.enter } },
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SUCCESS — `bounceIn` removed; aliased to `emphasize` (the one allowed spring).
// `pop` settles cleanly (no overshoot).
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/** @deprecated use `emphasize` — the one quarantined success spring. */
export const bounceIn: Variants = emphasize.variants;

export const pop: Variants = {
  initial: { scale: 0.96, opacity: 0 },
  animate: {
    scale: 1,
    opacity: 1,
    transition: SPRING.default,
  },
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PRESETS — ready-to-spread combinations.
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

/**
 * Calm button interaction — the scale was removed by the Settle cleanup
 * ledger. Press feedback is a quiet opacity dip only.
 */
export const buttonInteraction = {
  whileTap: { opacity: 0.85 },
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
    duration: DURATION.enter,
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
  duration: DURATION,

  // The authored Settle vocabulary — reach for these first.
  motion: MOTION,
  enter,
  exit,
  move,
  settle,
  emphasize,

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
