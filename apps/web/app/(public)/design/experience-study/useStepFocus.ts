"use client";

import { useEffect, useRef } from "react";

/** A sequential decision moves focus to its new question, not a removed control. */
export function useStepFocus(step: number) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(step);
  useEffect(() => {
    if (previousStep.current !== step) {
      headingRef.current?.focus();
      previousStep.current = step;
    }
  }, [step]);
  return headingRef;
}
