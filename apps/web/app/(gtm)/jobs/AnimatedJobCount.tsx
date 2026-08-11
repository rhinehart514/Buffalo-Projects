"use client";

import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

const COUNT_DURATION_MS = 360;

/** Tweens only the digits when a count changes and respects reduced motion. */
export function AnimatedJobCount({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  const [displayValue, setDisplayValue] = useState(value);
  const displayValueRef = useRef(value);

  useEffect(() => {
    const reducedMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (reducedMotion || displayValueRef.current === value) {
      displayValueRef.current = value;
      setDisplayValue(value);
      return;
    }

    const startValue = displayValueRef.current;
    const startedAt = performance.now();
    let frameId = 0;

    function update(now: number) {
      const progress = Math.min((now - startedAt) / COUNT_DURATION_MS, 1);
      const easedProgress = 1 - Math.pow(1 - progress, 3);
      const nextValue = Math.round(
        startValue + (value - startValue) * easedProgress,
      );

      displayValueRef.current = nextValue;
      setDisplayValue(nextValue);

      if (progress < 1) {
        frameId = window.requestAnimationFrame(update);
      }
    }

    frameId = window.requestAnimationFrame(update);
    return () => window.cancelAnimationFrame(frameId);
  }, [value]);

  return (
    <span
      aria-hidden="true"
      className={cn("inline-block tabular-nums", className)}
    >
      {displayValue.toLocaleString("en-US")}
    </span>
  );
}
