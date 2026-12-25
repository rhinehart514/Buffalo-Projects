/**
 * MotionProvider - Global motion configuration for the app
 * Provides reduced-motion support and consistent animation behavior
 */

"use client";

import { LazyMotion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";

import { DURATION, EASE } from "@/tokens/foundations";

const TWEEN_EASE = EASE.out as [number, number, number, number];

const loadFeatures = () =>
  import("./features").then((module) => module.default);

interface MotionProviderProps {
  children: ReactNode;
}

export function MotionProvider({ children }: MotionProviderProps) {
  // Motion reads the user preference without a first-frame effect race and suppresses
  // transform/layout gestures. Opacity paths still come from each token's `.reduced` variant.
  //
  // The default is a critically damped spring, not a tween: interrupted mid-flight
  // (hover out early, a panel closed while opening) it carries its velocity into
  // the new target instead of restarting from rest. `visualDuration` keeps it
  // timed like the enter tween it replaces. Opacity and colour keep the eased
  // tween, since a spring there only reads as a slower fade.
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig
        reducedMotion="user"
        transition={{
          type: "spring",
          visualDuration: DURATION.enter,
          bounce: 0,
          opacity: { duration: 0.2, ease: TWEEN_EASE },
          backgroundColor: { duration: 0.2, ease: TWEEN_EASE },
          color: { duration: 0.2, ease: TWEEN_EASE },
        }}
      >
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}
