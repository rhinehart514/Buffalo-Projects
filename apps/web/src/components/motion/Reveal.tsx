"use client";

/**
 * REVEAL — scattered pieces resolving into one record.
 *
 * Children stagger in and decelerate to rest. Reduced-motion users see all
 * content immediately. Timing comes from the shared motion tokens.
 */

import { m, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

import { GESTURES } from "@/lib/animations";

const STAGGER_SECONDS = 0.08;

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

/** Container that resolves its `RevealItem` children one after another. */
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
