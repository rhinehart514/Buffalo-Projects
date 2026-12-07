/**
 * MotionProvider - Global motion configuration for the app
 * Provides reduced-motion support and consistent animation behavior
 */

"use client";

import { LazyMotion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";

import { DURATION, EASE } from "@/lib/animations";

const loadFeatures = () =>
  import("./features").then((module) => module.default);

interface MotionProviderProps {
  children: ReactNode;
}

export function MotionProvider({ children }: MotionProviderProps) {
  // Motion reads the user preference without a first-frame effect race and suppresses
  // transform/layout gestures. Opacity paths still come from each token's `.reduced` variant.
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig
        reducedMotion="user"
        transition={{
          duration: DURATION.enter,
          ease: EASE.out as [number, number, number, number],
        }}
      >
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}
