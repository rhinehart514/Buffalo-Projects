"use client";

/**
 * Count - a number that counts up to its value when it first appears, and
 * steps to a new one when it changes. Still when the person asks for less
 * motion.
 */

import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

export function Count({ to }: { to: number }) {
  const still = useReducedMotion();
  const [shown, setShown] = useState(still ? to : 0);
  const from = useRef(0);
  useEffect(() => {
    if (still) {
      from.current = to;
      setShown(to);
      return undefined;
    }
    const start = performance.now();
    const begin = from.current;
    let frame = 0;
    const tick = (now: number) => {
      const part = Math.min(1, (now - start) / 520);
      const eased = 1 - (1 - part) ** 3;
      setShown(Math.round(begin + (to - begin) * eased));
      if (part < 1) {
        frame = window.requestAnimationFrame(tick);
      } else {
        from.current = to;
      }
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [still, to]);
  return <>{shown.toLocaleString("en-US")}</>;
}
