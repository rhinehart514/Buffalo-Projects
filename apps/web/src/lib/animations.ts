/**
 * Motion marks a real state change, then settles. Each intent has an
 * opacity-only or instant reduced-motion path; `emphasize` alone permits
 * overshoot for a real success. Only ambient product visuals may loop.
 */

import type { Transition, Variants } from "motion/react";

import { DURATION, EASE } from "@/tokens/foundations";

// The one spring that overshoots, for `emphasize` alone.
const BOUNCY_SPRING = {
  type: "spring" as const,
  stiffness: 400,
  damping: 22,
  mass: 1,
};

// Small travel distances (px) — motion is felt, not flung.
const TRAVEL = {
  enter: 8,
  settle: 8,
} as const;

// Each token exposes:
//   .transition       — the framer Transition for the full-motion path
//   .variants         — initial / animate / exit Variants
//   .reduced          — the prefers-reduced-motion Variants (opacity / instant)
//   .resolve(reduced) — pick .variants or .reduced for a given RM boolean
// Spread `.variants` onto a motion element, or call `.resolve(prefersReduced)`.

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

// enter — content arrives: fast-in, hard decelerate, small travel, rest.
const enterTransition: Transition = {
  duration: DURATION.enter,
  ease: EASE.out,
};
export const enter: IntentToken = withResolve(
  enterTransition,
  {
    initial: { opacity: 0, y: TRAVEL.enter },
    animate: {
      opacity: 1,
      y: 0,
      transition: enterTransition,
    },
    exit: {
      opacity: 0,
      y: -TRAVEL.enter,
      transition: { duration: DURATION.exit, ease: EASE.out },
    },
  },
  {
    initial: { opacity: 0 },
    animate: { opacity: 1, transition: { duration: DURATION.enter } },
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
      transition: { duration: DURATION.exit, ease: EASE.out },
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
  BOUNCY_SPRING,
  {
    initial: { scale: 0.9, opacity: 0 },
    animate: { scale: 1, opacity: 1, transition: BOUNCY_SPRING },
    exit: {
      scale: 0.96,
      opacity: 0,
      transition: { duration: DURATION.exit, ease: EASE.out },
    },
  },
  {
    initial: { opacity: 0 },
    animate: { opacity: 1, transition: { duration: DURATION.enter } },
    exit: { opacity: 0, transition: { duration: DURATION.exit } },
  },
);

/** For app/cli/login; anything else imports a token by its name. */
export const ANIMATIONS = { emphasize } as const;
