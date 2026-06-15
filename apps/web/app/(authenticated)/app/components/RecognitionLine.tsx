"use client";

/**
 * RecognitionLine — the "product notices you" surface.
 *
 * One quiet inline line that appears when the record reaches a REAL milestone
 * (an agent first wrote, routing opened, a vouch landed). It enters once with a
 * gentle slideUp + a blue Sparkles glyph, carries warm copy and a single
 * forward action, then becomes furniture. It is NEVER a meter, a percentage, a
 * streak, or a "3 of 5". The Hard Rules forbid maturity-as-a-bar; this is
 * maturity as a warm sentence.
 *
 * Recognition can only surface what is real — the caller passes a milestone
 * that already happened (computed from real depth/activity), never a synthetic
 * "you're 60% there" nudge. Being early reads as chapter one, not the bottom of
 * a ladder.
 */

import { m, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Sparkles } from "lucide-react";
import Link from "next/link";

import { enter } from "@/lib/animations";

export interface RecognitionMilestone {
  /** Stable id, used to gate "show once then become furniture". */
  id: string;
  /** Warm, plain-English recognition — what just became true. */
  message: string;
  /** Single forward action. */
  action: { label: string; href: string };
}

export function RecognitionLine({
  milestone,
}: {
  milestone: RecognitionMilestone;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <m.div
      key={milestone.id}
      initial={reduceMotion ? false : "initial"}
      animate="animate"
      variants={enter.resolve(reduceMotion ?? false)}
      transition={enter.transition}
      className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-shell border border-border/60 bg-muted/30 px-4 py-3"
    >
      <span className="flex items-center gap-2 text-[13px] leading-5 text-foreground">
        {/* The ONE rationed-blue truth marker: the glyph marks that a real
            milestone happened (success token = brand blue). Everything else on
            this line stays neutral ink. `text-primary` is neutral here, so the
            glyph must be `text-success` explicitly to carry the signal. */}
        <Sparkles
          size={15}
          strokeWidth={1.7}
          className="shrink-0 text-success"
          aria-hidden
        />
        {milestone.message}
      </span>
      <Link
        href={milestone.action.href}
        className="inline-flex items-center gap-1 text-[13px] font-medium text-foreground transition-colors hover:text-foreground/80"
      >
        {milestone.action.label}
        <ArrowUpRight size={14} strokeWidth={1.7} aria-hidden />
      </Link>
    </m.div>
  );
}
