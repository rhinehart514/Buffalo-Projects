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
 *
 * SANCTIONED EXCEPTIONS to "never loop" — the only places allowed to repeat,
 * each tied to a genuine, honest signal (do not add to this list lightly):
 *   1. `spin`            — genuine, deterministic blocking work only.
 *   2. skeleton sweep    — loads in flight; stops the instant content lands
 *                          (globals.css `.skeleton::after`).
 *   3. ambient surfaces  — <AmbientField/>'s living shader and the landing's
 *                          decorative field/caret loops (globals.css
 *                          `.buffalo-landing-field`). Intensity tracks REAL
 *                          activity; all reduced-motion guarded; never on the
 *                          record/workspace content surfaces.
 * Everything else marks a real state change and then settles. Success is the
 * single quarantined `emphasize` spring — never confetti, never a pulse.
 */

import type { Transition, Variants } from "framer-motion";

import { COLOR_PRIMITIVES } from "@/tokens/primitives/colors";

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
// THE FOUR GESTURES — the only sanctioned product motions.
//
// These do NOT introduce new timing. They COMPOSE the five intent tokens
// above into the four named feelings the product is allowed to express:
//
//   CATCH      work enters the record, lands, and settles with weight; the
//              trust marker confirms blue then settles neutral. (Signature.)
//   CONTINUITY a record/project element persists + morphs across surfaces —
//              owned by view transitions; see lib/continuity.ts for the
//              naming convention. (No framer variant; the browser drives it.)
//   REVEAL     scattered pieces resolve into one record / a through-line; a
//              real stat settles straight to its TRUE value (never counts up);
//              one blue underline draws once. (See <Reveal/> + <ThroughLine/>.)
//   PRESENCE   a single honest blue settle on a REAL write — never a pulse,
//              never a loop. (See `presenceFlash`; AmbientField carries the rest.)
//
// Every gesture is transform + opacity (+ a one-shot color tween on the trust
// marker only), spring/ease-out, interruptible, with a reduced-motion answer.
// The feeling to protect: relief + pride — caught, at rest, seen. Not confetti.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// The trust-marker color arc, in token primitives (framer tweens hex, not CSS
// vars). Blue = the live/active signal (`--success` is brand blue); neutral =
// at rest. The two ramps are kept in sync with the semantic tokens by hand.
export const TRUST_BLUE = COLOR_PRIMITIVES.blue[400];
export const TRUST_NEUTRAL = COLOR_PRIMITIVES.neutral[500];

// CATCH — the row lands (settle travel + fade), holds, then comes to rest.
// Spring, no overshoot. The companion trust-marker arc is `catchTrustMarker`.
const catchLandTransition: Transition = SPRING.default;
const catchVariants: Variants = {
  initial: { opacity: 0, y: TRAVEL.settle },
  animate: { opacity: 1, y: 0, transition: catchLandTransition },
  exit: {
    opacity: 0,
    y: -TRAVEL.enter,
    transition: { duration: DURATION.exit, ease: EASE.in },
  },
};
const catchReduced: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: DURATION.enter } },
  exit: { opacity: 0, transition: { duration: DURATION.exit } },
};

/**
 * The trust marker's "confirmed → at rest" color arc. Apply to the element
 * whose `color` carries the marker glyph. Blue for a beat, then settles
 * neutral. One-shot; never loops. Pass the resolved value to a motion element:
 *   <m.span initial={reduced ? false : catchTrustMarker.initial}
 *           animate={catchTrustMarker.animate} />
 */
export const catchTrustMarker = {
  initial: { color: TRUST_BLUE },
  animate: {
    color: TRUST_NEUTRAL,
    transition: { duration: 1.1, ease: EASE.gentle, delay: 0.15 },
  },
  reduced: { color: TRUST_NEUTRAL },
} as const;

// REVEAL — a stat/line resolves into place: settle travel, decelerate to rest.
// The number is rendered at its TRUE value and mounted; it never counts up.
const revealVariants: Variants = {
  initial: { opacity: 0, y: TRAVEL.settle },
  animate: { opacity: 1, y: 0, transition: settleTransition },
  exit: {
    opacity: 0,
    transition: { duration: DURATION.exit, ease: EASE.in },
  },
};
const revealReduced: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: DURATION.settle } },
  exit: { opacity: 0, transition: { duration: DURATION.exit } },
};

// The blue underline draws once, left-to-right, then rests. scaleX only.
const throughLineUnderline: Variants = {
  initial: { scaleX: 0, opacity: 0 },
  animate: {
    scaleX: 1,
    opacity: 1,
    transition: { duration: DURATION.settle, ease: EASE.gentle },
  },
};
const throughLineUnderlineReduced: Variants = {
  initial: { scaleX: 1, opacity: 1 },
  animate: { scaleX: 1, opacity: 1 },
};

/**
 * presenceFlash — a single honest blue settle on a REAL write. One shot: a
 * brief blue glow that fades to nothing. No pulse, no loop, no implied
 * activity. Trigger it only when a genuine state change lands.
 *   <m.span initial="initial" animate="flash" variants={presenceFlash.variants} />
 * For reduced motion, render the rested frame (opacity 0) — nothing flashes.
 */
const presenceFlashTransition: Transition = {
  duration: DURATION.settle,
  ease: EASE.gentle,
};
export const presenceFlash = {
  transition: presenceFlashTransition,
  variants: {
    initial: { opacity: 0 },
    // rise quickly, settle back to rest — keyframed in one shot, never repeats.
    flash: {
      opacity: [0, 1, 0],
      transition: { duration: 0.9, ease: EASE.gentle, times: [0, 0.25, 1] },
    },
  } satisfies Variants,
  reduced: {
    initial: { opacity: 0 },
    flash: { opacity: 0 },
  } satisfies Variants,
  resolve: (prefersReduced: boolean) =>
    prefersReduced ? presenceFlash.reduced : presenceFlash.variants,
} as const;

const catchToken: IntentToken = withResolve(
  catchLandTransition,
  catchVariants,
  catchReduced,
);

const revealToken: IntentToken = withResolve(
  settleTransition,
  revealVariants,
  revealReduced,
);

/**
 * GESTURES — the four sanctioned motions, composed from the intent tokens.
 * Reach for these (not raw springs) when building a surface, so the four
 * feelings stay single-sourced and identical everywhere.
 *
 *   GESTURES.catch        IntentToken for a record entry landing + settling.
 *   GESTURES.catchTrustMarker  the blue→neutral marker arc that pairs with it.
 *   GESTURES.reveal       IntentToken for a stat/line resolving to rest.
 *   GESTURES.throughLineUnderline  the one blue underline that draws once.
 *   GESTURES.presenceFlash a single honest blue settle on a real write.
 *
 * Continuity is not here — it is a view-transition convention, not a framer
 * variant. See `lib/continuity.ts`.
 */
export const GESTURES = {
  catch: catchToken,
  catchTrustMarker,
  reveal: revealToken,
  throughLineUnderline,
  throughLineUnderlineReduced,
  presenceFlash,
  resolveThroughLineUnderline: (prefersReduced: boolean): Variants =>
    prefersReduced ? throughLineUnderlineReduced : throughLineUnderline,
} as const;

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
// STAGGER CONTAINERS — orchestration variants kept for list reveals.
// The shape-named single-item variants (fadeIn/slideUp/slideDown/scaleIn/
// blurIn/staggerItem) were retired into the five intent tokens.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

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

// The decorative hover set (lift/scale/glow/magnetic) and `numberFlip` were
// removed by the Settle cleanup ledger — use `settle` for landing values and
// quiet opacity-dip press feedback for interaction.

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

// `pulse` and `bounceIn` were removed by the Settle cleanup ledger (no looping
// affordances; success belongs to `emphasize`). The shape-named presets
// (pageEntrance/cardEntrance/modalEntrance/dropdownEntrance/buttonInteraction/
// pop) were retired into the five intent tokens.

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

  // The four sanctioned product gestures (composed from the intent tokens).
  gestures: GESTURES,

  variants: {
    staggerContainer,
    staggerContainerInView,
    staggerItemInView,
    workspaceStagger,
    shimmer,
    spin,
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

  utils: {
    getStaggerDelay,
    createSpring,
    createEase,
  },
} as const;
