/**
 * MotionProvider - Global motion configuration for the app
 * Provides reduced-motion support and consistent animation behavior
 */

"use client";

import { LazyMotion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";

import { EASE } from "@/lib/animations";

const loadFeatures = () =>
  import("./features").then((module) => module.default);

interface MotionProviderProps {
  children: ReactNode;
}

export function MotionProvider({ children }: MotionProviderProps) {
  // `"user"` lets framer read `(prefers-reduced-motion)` directly — SSR-safe and
  // with no first-frame race (the old state+effect path rendered one frame of
  // full motion before the effect corrected it). It also auto-suppresses any
  // ungoverned transform gestures (e.g. `whileTap` scale) for reduced-motion
  // users. Note: transform/layout only — token opacity reduced paths still
  // come from each intent token's `.reduced` variant.
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig
        reducedMotion="user"
        transition={{
          duration: 0.3,
          ease: EASE.out as [number, number, number, number],
        }}
      >
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}
