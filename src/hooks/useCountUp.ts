"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Animated counting hook using window.requestAnimationFrame.
 * Smoothly counts from 0 to target with ease-out deceleration.
 * Respects prefers-reduced-motion (returns target immediately).
 */
export function useCountUp(target: number, duration = 600): number {
  const [value, setValue] = useState(0);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (hasAnimated.current) {
      return;
    }
    hasAnimated.current = true;

    if (target === 0) {
      setValue(0);
      return;
    }

    // Respect reduced motion
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (prefersReduced) {
      setValue(target);
      return;
    }

    const start = performance.now();
    let rafId: number;

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      // Ease-out deceleration: 1 - (1 - t)^3
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(eased * target));

      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, duration]);

  return value;
}
