"use client";

/**
 * CATCH — the signature gesture, as a reusable wrapper.
 *
 * When work enters the record, it LANDS and SETTLES with weight (a clean spring,
 * no bounce), ending in the "confirmed, now at rest" beat: the trust marker
 * goes blue → neutral as it settles. The feeling is relief — work caught before
 * it vanished, now at rest. Not celebration.
 *
 * This formalizes the original landing record-preview choreography into two
 * importable parts:
 *
 *   <CatchList>            an AnimatePresence list where each entry lands and
 *                          settles as it mounts (and leaves cleanly).
 *     <CatchItem key=…>    one entry. Wraps GESTURES.catch.
 *   </CatchList>
 *
 *   <TrustMarker>          the blue→neutral marker that confirms then rests.
 *                          Pair it with a CatchItem's leading icon.
 *
 * All timing comes from GESTURES.catch / GESTURES.catchTrustMarker — no literals.
 * Reduced motion: items fade in/out, the marker mounts already neutral.
 */

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

import { GESTURES } from "@/lib/animations";
import { cn } from "@/lib/utils";

// ─── CatchList (AnimatePresence container) ─────────────────────────────────

interface CatchListProps {
  children: ReactNode;
  className?: string;
  /** Pass `as="ul"` for a semantic list (default `div`). */
  as?: "div" | "ul";
}

/**
 * Wraps children in an AnimatePresence so CatchItems land on mount and leave on
 * unmount. `initial={false}` so already-present rows don't replay on first
 * paint — only newly added work performs the Catch.
 */
export function CatchList({ children, className, as = "div" }: CatchListProps) {
  const Tag = as === "ul" ? "ul" : "div";
  return (
    <Tag className={className}>
      <AnimatePresence initial={false}>{children}</AnimatePresence>
    </Tag>
  );
}

// ─── CatchItem (a record entry landing + settling) ─────────────────────────

interface CatchItemProps {
  children: ReactNode;
  className?: string;
  /** Render as an <li> when inside a CatchList as="ul". */
  as?: "div" | "li";
}

/**
 * One record entry. Lands with weight and settles (spring, no overshoot) when
 * it mounts; exits cleanly. Always give it a stable `key` at the call site so
 * AnimatePresence can track it.
 */
export function CatchItem({ children, className, as = "div" }: CatchItemProps) {
  const reduce = useReducedMotion() ?? false;
  const variants = reduce ? GESTURES.catch.reduced : GESTURES.catch.variants;
  // NB: no `layout` prop — the app's LazyMotion uses `domAnimation` features
  // only, which do not include layout animations. Catch is transform+opacity.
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

// ─── TrustMarker (blue → neutral as the entry settles) ─────────────────────

interface TrustMarkerProps {
  children: ReactNode;
  className?: string;
}

/**
 * The trust marker that confirms blue for a beat, then settles neutral — the
 * "now at rest" punctuation of a Catch. Put the entry's leading provenance glyph
 * inside it. Drives `color` only (the glyph inherits via currentColor).
 */
export function TrustMarker({ children, className }: TrustMarkerProps) {
  const reduce = useReducedMotion() ?? false;
  return (
    <m.span
      aria-hidden
      initial={reduce ? false : GESTURES.catchTrustMarker.initial}
      animate={
        reduce
          ? GESTURES.catchTrustMarker.reduced
          : GESTURES.catchTrustMarker.animate
      }
      className={cn("inline-flex shrink-0", className)}
    >
      {children}
    </m.span>
  );
}

export { AnimatePresence };
