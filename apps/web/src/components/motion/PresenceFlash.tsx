"use client";

/**
 * PRESENCE — the fourth gesture, as a one-shot.
 *
 * An HONEST sign the ecosystem is awake: a SINGLE blue settle when a REAL write
 * lands. Never a pulse, never a loop, never fabricated activity. You bump
 * `flashKey` (or toggle `active`) the instant a genuine state change happens; a
 * brief blue glow rises and settles back to nothing, once.
 *
 * The ambient half of presence (the slowly-living field whose intensity scales
 * with real cadence) lives in AmbientField — this is only the discrete "a write
 * just happened" punctuation that rides on top of it.
 *
 * Reduced motion: renders nothing visible (no flash). Transform/opacity only.
 */

import { AnimatePresence, m, useReducedMotion } from "framer-motion";

import { presenceFlash } from "@/lib/animations";
import { cn } from "@/lib/utils";

interface PresenceFlashProps {
  /**
   * A value that CHANGES each time a real write lands (e.g. the new entry id,
   * or an incrementing counter). Each distinct value fires exactly one flash.
   * Leave undefined / unchanged to stay at rest.
   */
  flashKey?: string | number | null;
  className?: string;
}

/**
 * A small blue dot/overlay that flashes once per real write and settles. Place
 * it next to the thing that changed (a live marker, a row, a header dot).
 */
export function PresenceFlash({ flashKey, className }: PresenceFlashProps) {
  const reduce = useReducedMotion() ?? false;
  const variants = presenceFlash.resolve(reduce);

  return (
    <span
      aria-hidden
      className={cn("pointer-events-none relative inline-flex", className)}
    >
      <AnimatePresence mode="wait">
        {flashKey != null && (
          <m.span
            key={flashKey}
            variants={variants}
            initial="initial"
            animate="flash"
            className="absolute inset-0 rounded-full bg-success"
          />
        )}
      </AnimatePresence>
    </span>
  );
}
