"use client";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// <SynthesisScroll> — the cinematic shell for the synthesis session.
//
// A darkened single 56rem column on page-black (#080808 → `bg-canvas`), chrome
// stripped, with a PERSISTENT low-contrast Skip top-right (the senior / "too
// cool" guard — the show is never a trap). Beats auto-advance off REAL state:
// the result is computed server-side first, so each beat reveals an already-
// finished fact. Respects prefers-reduced-motion (no auto-play; everything is
// shown at once and the builder steps through).
//
// The shell is presentation only — beat content + synthesis state live in the
// orchestrator (screen.tsx) and are passed in as the active beat node.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { AnimatePresence, m } from "framer-motion";
import { type ReactNode } from "react";

import { EASE } from "@/lib/animations";
import { cn } from "@/lib/utils";

export function SynthesisScroll({
  beatKey,
  onSkip,
  skipLabel = "Skip the show",
  children,
}: {
  /** A stable key per beat — drives the cross-beat transition. */
  beatKey: string;
  /** Jump straight to curation/claim. Always available. null = no skip. */
  onSkip: (() => void) | null;
  skipLabel?: string;
  children: ReactNode;
}) {
  // Page-black #080808 (neutral[0]) — DEEPER than the everyday #111 surface, a
  // deliberate wow-register cue (REDESIGN-VISUAL "Canvas (reconciled)").
  return (
    <div className="relative flex min-h-[100svh] w-full flex-col items-center bg-[#080808]">
      {onSkip && (
        <button
          type="button"
          onClick={onSkip}
          className={cn(
            "absolute right-5 top-5 z-20 rounded-button px-2.5 py-1.5 text-[12.5px]",
            "text-foreground-tertiary transition-colors hover:text-foreground-secondary",
            "focus-blue",
          )}
        >
          {skipLabel} &rarr;
        </button>
      )}

      <div className="flex w-full max-w-[56rem] flex-1 flex-col justify-center px-6 py-20 sm:px-10">
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={beatKey}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease: EASE.out }}
            className="w-full"
          >
            {children}
          </m.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
