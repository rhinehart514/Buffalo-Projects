"use client";

/**
 * CATCH — the signature gesture, as a reusable wrapper.
 *
 * When work enters the record, it lands and settles with weight. The feeling
 * is relief: work caught before it vanished, now at rest. Not celebration.
 *
 * All timing comes from GESTURES.catch. Reduced motion fades items in or out.
 */

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

import { GESTURES } from "@/lib/animations";

interface CatchListProps {
  children: ReactNode;
  className?: string;
  /** Pass `as="ul"` for a semantic list (default `div`). */
  as?: "div" | "ul";
}

/**
 * Wraps children in an AnimatePresence so CatchItems land on mount and leave on
 * unmount. `initial={false}` keeps already-present rows from replaying.
 */
export function CatchList({ children, className, as = "div" }: CatchListProps) {
  const Tag = as === "ul" ? "ul" : "div";
  return (
    <Tag className={className}>
      <AnimatePresence initial={false}>{children}</AnimatePresence>
    </Tag>
  );
}

interface CatchItemProps {
  children: ReactNode;
  className?: string;
  /** Render as an <li> when inside a CatchList as="ul". */
  as?: "div" | "li";
}

/** A record entry that lands and settles when it mounts, then exits cleanly. */
export function CatchItem({ children, className, as = "div" }: CatchItemProps) {
  const reduce = useReducedMotion() ?? false;
  const variants = reduce ? GESTURES.catch.reduced : GESTURES.catch.variants;
  const Comp = as === "li" ? m.li : m.div;
  return (
    <Comp
      variants={variants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={className}
    >
      {children}
    </Comp>
  );
}
