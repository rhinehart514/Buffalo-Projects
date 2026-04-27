/**
 * Semantic Motion Tokens
 *
 * Component-specific motion mappings
 * Apple-inspired timing
 */

import {
  DELAY,
  DURATION,
  EASING,
  KEYFRAMES,
  TRANSITION,
} from "../primitives/motion";

// Re-export primitives for convenience
export { DELAY, DURATION, EASING, KEYFRAMES, TRANSITION };

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// COMPONENT-SPECIFIC MOTION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const BUTTON_MOTION = {
  hover: {
    transition: TRANSITION.all.fast,
    transform: "translateY(-1px)",
  },
  active: {
    transition: TRANSITION.transform.fast,
    transform: "translateY(0) scale(0.98)",
  },
  loading: {
    spin: `spin ${DURATION.slower} linear infinite`,
  },
} as const;

export const CARD_MOTION = {
  hover: {
    transition: TRANSITION.all.DEFAULT,
    transform: "translateY(-2px)",
    shadow: "0 4px 12px rgba(0, 0, 0, 0.15)",
  },
  enter: {
    animation: `slideInUp ${DURATION.DEFAULT} ${EASING.appleOut}`,
  },
} as const;

export const MODAL_MOTION = {
  backdrop: {
    enter: `fadeIn ${DURATION.modal} ${EASING.appleOut}`,
    exit: `fadeOut ${DURATION.fast} ${EASING.appleIn}`,
  },
  content: {
    enter: `scaleIn ${DURATION.modal} ${EASING.appleOut}`,
    exit: `scaleOut ${DURATION.fast} ${EASING.appleIn}`,
  },
} as const;

export const DROPDOWN_MOTION = {
  enter: {
    animation: `slideInUp ${DURATION.dropdown} ${EASING.appleOut}`,
  },
  exit: {
    animation: `fadeOut ${DURATION.micro} ${EASING.appleIn}`,
  },
} as const;

export const TOOLTIP_MOTION = {
  enter: {
    animation: `fadeIn ${DURATION.tooltip} ${EASING.appleOut}`,
  },
  exit: {
    animation: `fadeOut ${DURATION.micro} ${EASING.appleIn}`,
  },
} as const;

export const SIDEBAR_MOTION = {
  enter: {
    transition: TRANSITION.all.slow,
    transform: "translateX(0)",
  },
  exit: {
    transition: TRANSITION.all.DEFAULT,
    transform: "translateX(-100%)",
  },
} as const;

export const TOAST_MOTION = {
  enter: {
    animation: `slideInRight ${DURATION.DEFAULT} ${EASING.appleOut}`,
  },
  exit: {
    animation: `slideInRight ${DURATION.fast} ${EASING.appleIn} reverse`,
  },
} as const;

export const PAGE_MOTION = {
  enter: {
    animation: `fadeIn ${DURATION.page} ${EASING.appleOut}`,
  },
  exit: {
    animation: `fadeOut ${DURATION.fast} ${EASING.appleIn}`,
  },
} as const;

export const SKELETON_MOTION = {
  pulse: `pulse ${DURATION.slower} ${EASING.appleInOut} infinite`,
} as const;

export const STAGGER_DELAYS = {
  fast: [0, 50, 100, 150, 200],
  normal: [0, 75, 150, 225, 300],
  slow: [0, 100, 200, 300, 400],
} as const;

export function getStaggerDelay(
  index: number,
  speed: "fast" | "normal" | "slow" = "normal",
): number {
  const delays = STAGGER_DELAYS[speed];
  return delays[Math.min(index, delays.length - 1)] ?? 0;
}
