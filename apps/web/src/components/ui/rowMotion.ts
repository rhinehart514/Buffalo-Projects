"use client";

import { useReducedMotion } from "framer-motion";

import { ANIMATIONS } from "@/lib/animations";

/** Shared calm entrance for row compositions that opt into motion. */
export function useRowEntrance(animated: boolean) {
  const reduce = useReducedMotion() ?? false;
  return animated
    ? {
        variants: ANIMATIONS.enter.resolve(reduce),
        initial: "initial" as const,
        animate: "animate" as const,
      }
    : {};
}
