"use client";

import { AnimatePresence, m } from "framer-motion";
import type { ReactNode } from "react";

import { BRAND_BLUE } from "@/data/buffalo-events";
import { EASE, SPRING } from "@/lib/animations";

/**
 * One full-height "room" in the deck. Carries the active space's hue as a
 * low-opacity radial ambient field over the ink canvas, and animates entry
 * with a spring x + blur. mode="wait" so the outgoing room exits before the
 * incoming one arrives — the chromatic cross-fade between colored rooms.
 */
export function SpaceCanvas({
  spaceKey,
  hue,
  tinted = true,
  children,
}: {
  spaceKey: string;
  hue?: string;
  tinted?: boolean;
  children: ReactNode;
}) {
  const field = hue ?? BRAND_BLUE;
  const backgroundImage = tinted
    ? `radial-gradient(ellipse 70% 55% at 0% 0%, ${field}1F 0%, transparent 65%)`
    : undefined;

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden bg-background">
      <AnimatePresence mode="wait">
        <m.section
          key={spaceKey}
          initial={{ opacity: 0, x: 32, filter: "blur(4px)" }}
          animate={{
            opacity: 1,
            x: 0,
            filter: "blur(0px)",
            transition: SPRING.gentle,
          }}
          exit={{
            opacity: 0,
            x: -24,
            filter: "blur(4px)",
            transition: { duration: 0.18, ease: EASE.in },
          }}
          style={{ backgroundImage }}
          className="absolute inset-0 flex flex-col"
        >
          {children}
        </m.section>
      </AnimatePresence>
    </div>
  );
}

/** Sticky-ish header for a space: hue accent bar, title, blurb. */
export function SpaceHeader({
  title,
  blurb,
  hue,
}: {
  title: string;
  blurb: string;
  hue: string;
}) {
  return (
    <div className="shrink-0 px-6 pb-3 pt-7 md:px-9">
      <div
        aria-hidden
        className="mb-3.5 h-1 w-[34px] rounded"
        style={{ backgroundColor: hue }}
      />
      <h1 className="text-[28px] font-semibold tracking-tight text-foreground">
        {title}
      </h1>
      <p className="mt-1.5 max-w-[460px] text-[14px] leading-relaxed text-foreground-secondary">
        {blurb}
      </p>
    </div>
  );
}
