"use client";

/**
 * CatchButton — the single canonical send control.
 *
 * The signature "catch" gesture: a control milled from the same object material
 * as `BentoTile` (inset top highlight + layered base shadow) that depresses on
 * press. Each real commit morphs the glyph arrow → check and blooms exactly ONE
 * blue ring that confirms, then settles — never a loop. Disabled is an honest
 * mute (not a grey rectangle), and the whole thing respects reduced motion.
 *
 * Promoted out of LandingComposer (where it lived as a private function) so the
 * landing composer, DropField, and any future send surface share ONE control
 * instead of re-implementing "the send" three ways (UXandIA Part 1.7, one
 * vocabulary). The send IS the heartbeat of the witness interaction, so it
 * carries the craft everywhere it appears.
 *
 * Two shapes from one control:
 *   - default (no `label`): the circular signature send (size-9 milled disc).
 *   - with `label`: a pill that keeps the same morph + ring + disabled register
 *     for surfaces that need a worded affordance (e.g. DropField's "Add").
 *
 * The confirm beat is driven by `caughtKey` — bump it once per REAL commit and
 * the glyph flips to a check + one ring blooms. It only ever fires on a real
 * add, so blue stays rationed to genuine moments.
 */

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { type ReactNode, useEffect, useState } from "react";

import { ArrowUp, Check } from "@/icons";
import { cn } from "@/lib/utils";

export interface CatchButtonProps {
  /** Whether the control can fire. Disabled is an honest mute, not a grey box. */
  enabled?: boolean;
  /**
   * Bump by 1 on each REAL commit to play the confirm beat (arrow → check + one
   * blue ring). Stays at its initial value to keep the control at rest.
   */
  caughtKey?: number;
  /** Fired on click. */
  onClick?: () => void;
  /**
   * Optional worded affordance. When set, the control renders as a pill (the
   * label + morphing glyph); omit it for the circular signature send.
   */
  label?: ReactNode;
  /** Reflects an in-flight handoff — pauses the confirm beat semantics. */
  isLoading?: boolean;
  /** Accessible name. Defaults to "Catch" (icon-only) — always pass for clarity. */
  ariaLabel?: string;
  type?: "button" | "submit";
  className?: string;
}

// The one rationed-blue focus/confirm token — never a raw hex. `--ring`
// resolves to HSL channels (the generated `--blue-400`), so it stays in lockstep
// with the focus-ring law and re-themes with the system.
const RING_BLUE = "hsl(var(--ring))";

/** The arrow → check morph the catch performs. Shared by both shapes. */
function CatchGlyph({
  confirming,
  reduce,
  size,
}: {
  confirming: boolean;
  reduce: boolean;
  size: string;
}) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <m.span
        key={confirming ? "check" : "arrow"}
        initial={reduce ? false : { opacity: 0, scale: 0.7, y: 3 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={reduce ? undefined : { opacity: 0, scale: 0.7, y: -3 }}
        transition={{ duration: 0.16, ease: "easeOut" }}
        className="grid place-items-center"
      >
        {confirming ? (
          <Check className={size} strokeWidth={2.5} aria-hidden="true" />
        ) : (
          <ArrowUp className={size} strokeWidth={2} aria-hidden="true" />
        )}
      </m.span>
    </AnimatePresence>
  );
}

export function CatchButton({
  enabled = true,
  caughtKey = 0,
  onClick,
  label,
  isLoading = false,
  ariaLabel,
  type = "button",
  className,
}: CatchButtonProps) {
  const reduce = useReducedMotion() ?? false;
  const [confirming, setConfirming] = useState(false);

  // Each catch flips the glyph to a check for a beat, then settles back. Driven
  // by the real commit counter, so the confirm only ever fires on a real add.
  useEffect(() => {
    if (caughtKey <= 0) {
      return;
    }
    setConfirming(true);
    const t = setTimeout(() => setConfirming(false), 750);
    return () => clearTimeout(t);
  }, [caughtKey]);

  const isEnabled = enabled && !isLoading;
  const hasLabel = label != null && label !== false;

  // One blue ring per catch — confirms, then settles. Suppressed under reduced
  // motion. Keyed by the commit so it replays on each real add.
  const ring =
    confirming && !reduce ? (
      <AnimatePresence>
        <m.span
          key={caughtKey}
          aria-hidden
          initial={{ opacity: 0.55, scale: 0.72 }}
          animate={{ opacity: 0, scale: 1.85 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.55, ease: "easeOut" }}
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{ boxShadow: `0 0 0 2px ${RING_BLUE}` }}
        />
      </AnimatePresence>
    ) : null;

  // ── Pill shape (worded affordance) ──────────────────────────────────
  if (hasLabel) {
    return (
      <button
        type={type}
        disabled={!isEnabled}
        onClick={onClick}
        aria-label={ariaLabel}
        aria-busy={isLoading || undefined}
        className={cn(
          "focus-blue relative inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium",
          "transition-[transform,background-color,box-shadow,color] duration-200 ease-out",
          isEnabled
            ? "bg-foreground text-background shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22),0_1px_2px_rgba(0,0,0,0.22),0_5px_12px_-3px_rgba(0,0,0,0.4)] hover:-translate-y-px active:translate-y-0 active:shadow-[inset_0_1px_3px_rgba(0,0,0,0.4)] motion-reduce:hover:translate-y-0"
            : "cursor-not-allowed bg-muted text-foreground-tertiary",
          className,
        )}
      >
        {/* The ring blooms from the trailing glyph's circle on a pill. */}
        <span>{label}</span>
        <span className="relative grid size-4 place-items-center">
          {ring}
          <CatchGlyph confirming={confirming} reduce={reduce} size="size-3.5" />
        </span>
      </button>
    );
  }

  // ── Circular signature send (default) ───────────────────────────────
  return (
    <button
      type={type}
      disabled={!isEnabled}
      onClick={onClick}
      aria-label={ariaLabel ?? "Catch"}
      aria-busy={isLoading || undefined}
      className={cn(
        "focus-blue relative grid size-9 shrink-0 place-items-center rounded-full",
        "transition-[transform,background-color,box-shadow,color] duration-200 ease-out",
        isEnabled
          ? // The object register: catches light on top, lifts on hover,
            // depresses on press (inset shadow) — a real control, not a swatch.
            "bg-foreground text-background shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22),0_1px_2px_rgba(0,0,0,0.22),0_5px_12px_-3px_rgba(0,0,0,0.4)] hover:-translate-y-px active:translate-y-0 active:shadow-[inset_0_1px_3px_rgba(0,0,0,0.4)] motion-reduce:hover:translate-y-0"
          : "cursor-not-allowed bg-muted text-foreground-tertiary",
        className,
      )}
    >
      {ring}
      <CatchGlyph confirming={confirming} reduce={reduce} size="size-4" />
    </button>
  );
}
