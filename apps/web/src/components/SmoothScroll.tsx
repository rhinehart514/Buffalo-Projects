"use client";

import Lenis from "lenis";
import { useEffect } from "react";

export function SmoothScroll() {
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (prefersReducedMotion) {
      return;
    }

    const lenis = new Lenis({
      duration: 1.2,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
    });

    let frame = 0;

    function raf(time: number) {
      lenis.raf(time);
      frame = window.requestAnimationFrame(raf);
    }
    frame = window.requestAnimationFrame(raf);

    return () => {
      if (frame !== 0) {
        window.cancelAnimationFrame(frame);
      }
      lenis.destroy();
    };
  }, []);

  return null;
}
