"use client";

/**
 * REVEAL — the third gesture, as a reusable surface.
 *
 * Scattered pieces resolve into ONE record / a through-line. The payoff is
 * pride / being seen, never spectacle. The rules this component enforces so
 * every surface reveals identically:
 *
 *   - Stats settle straight to their TRUE value. They are rendered as their
 *     real text and mounted; they NEVER count up from zero (a counter implies
 *     the system is computing — it isn't; the value is already known).
 *   - Children stagger in, decelerating to rest (GESTURES.reveal).
 *   - The through-line lands LAST, after the pieces.
 *   - Exactly ONE blue underline draws once beneath the through-line, then
 *     rests (GESTURES.throughLineUnderline). No second accent.
 *   - prefers-reduced-motion: everything is present immediately, the underline
 *     is already drawn. No motion, no missing content.
 *
 * Drive timing only through the motion tokens — no literals here.
 */

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import type { ElementType, ReactNode } from "react";

import { DURATION, EASE, GESTURES } from "@/lib/animations";
import { cn } from "@/lib/utils";

const STAGGER_SECONDS = 0.08;

// ─── Reveal (container) ────────────────────────────────────────────────────

interface RevealProps {
  children: ReactNode;
  className?: string;
  /** Stagger between immediate children. Defaults to the house stagger. */
  stagger?: number;
  /** Delay before the first child resolves. */
  delay?: number;
  /** Run only when scrolled into view instead of on mount. */
  whileInView?: boolean;
}

/**
 * Container that resolves its `RevealItem` children one after another. Place
 * `RevealStat`, `RevealItem`, and a trailing `ThroughLine` inside.
 */
export function Reveal({
  children,
  className,
  stagger = STAGGER_SECONDS,
  delay = 0,
  whileInView = false,
}: RevealProps) {
  const reduce = useReducedMotion() ?? false;

  const container = {
    initial: {},
    animate: {
      transition: reduce
        ? {}
        : { staggerChildren: stagger, delayChildren: delay },
    },
  };

  const viewProps = whileInView
    ? {
        initial: "initial" as const,
        whileInView: "animate" as const,
        viewport: { once: true, margin: "-10% 0px" },
      }
    : { initial: "initial" as const, animate: "animate" as const };

  return (
    <m.div variants={container} {...viewProps} className={className}>
      {children}
    </m.div>
  );
}

// ─── RevealItem (a piece resolving into place) ─────────────────────────────

interface RevealItemProps {
  children: ReactNode;
  className?: string;
}

/** A scattered piece that settles into the resolved record. */
export function RevealItem({ children, className }: RevealItemProps) {
  const reduce = useReducedMotion() ?? false;
  const variants = reduce ? GESTURES.reveal.reduced : GESTURES.reveal.variants;
  return (
    <m.div variants={variants} className={className}>
      {children}
    </m.div>
  );
}

// ─── RevealStat (a real number settling to its TRUE value) ─────────────────

interface RevealStatProps {
  /**
   * The already-known TRUE value, rendered verbatim. Pass a formatted string
   * ("12", "3 vouches", "—"). It is NOT animated digit-by-digit; it settles
   * into place at its real value.
   */
  value: ReactNode;
  label?: ReactNode;
  className?: string;
  valueClassName?: string;
  labelClassName?: string;
}

/**
 * A stat that settles straight to its TRUE value (never counts up). The number
 * is rendered as real text; only its container settles into place.
 */
export function RevealStat({
  value,
  label,
  className,
  valueClassName,
  labelClassName,
}: RevealStatProps) {
  const reduce = useReducedMotion() ?? false;
  const variants = reduce ? GESTURES.reveal.reduced : GESTURES.reveal.variants;
  return (
    <m.div variants={variants} className={className}>
      <span
        className={cn(
          "block font-mono text-2xl font-semibold tabular-nums text-foreground",
          valueClassName,
        )}
      >
        {value}
      </span>
      {label != null && (
        <span
          className={cn(
            "mt-1 block text-xs text-foreground-secondary",
            labelClassName,
          )}
        >
          {label}
        </span>
      )}
    </m.div>
  );
}

// ─── ThroughLine (lands last; one blue underline draws once) ───────────────

interface ThroughLineProps {
  children: ReactNode;
  className?: string;
  /** Render the single blue underline that draws once. Default true. */
  underline?: boolean;
  /**
   * Semantic element for the through-line. The climax is the page's primary
   * statement, so a caller can render it as a real heading (`as="h2"`) for AT
   * landmarks instead of a generic div. Defaults to `div`.
   */
  as?: Extract<ElementType, "div" | "h1" | "h2" | "h3" | "p">;
}

/**
 * The resolved through-line — the one sentence the pieces add up to. Lands last
 * (place it last inside <Reveal/>) and draws a single blue underline once.
 */
export function ThroughLine({
  children,
  className,
  underline = true,
  as = "div",
}: ThroughLineProps) {
  const reduce = useReducedMotion() ?? false;
  const itemVariants = reduce
    ? GESTURES.reveal.reduced
    : GESTURES.reveal.variants;
  const underlineVariants = GESTURES.resolveThroughLineUnderline(reduce);
  const Comp =
    as === "h1"
      ? m.h1
      : as === "h2"
        ? m.h2
        : as === "h3"
          ? m.h3
          : as === "p"
            ? m.p
            : m.div;

  return (
    <Comp variants={itemVariants} className={cn("relative", className)}>
      {children}
      {underline && (
        <m.span
          aria-hidden
          variants={underlineVariants}
          // draws after the text lands; settle timing keeps it unhurried.
          transition={{
            duration: DURATION.settle,
            ease: EASE.gentle,
            delay: reduce ? 0 : 0.12,
          }}
          className="mt-1.5 block h-[2px] w-full origin-left rounded-full bg-success"
        />
      )}
    </Comp>
  );
}

// Re-export AnimatePresence so a surface that wraps Reveal in mount/unmount
// can pull it from the same module without a second framer import.
export { AnimatePresence };
