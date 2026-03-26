"use client";

import { AnimatePresence, m } from "framer-motion";
import Link from "next/link";
import { useEffect, useState } from "react";

import {
  liftHover,
  numberFlip,
  staggerContainer,
  staggerItem,
} from "@/lib/animations";
import { COHORT, COHORT_START_LABEL } from "@/constants/cohort";

const COHORT_OFFERINGS = [
  { label: "5-Week Shipping Cycles", ready: true },
  { label: "Accountability Partner", ready: false },
  { label: "Startup Match Finder", ready: false },
  { label: "AI Tool Training", ready: false },
  { label: "Buffalo Resources", ready: false },
  { label: "Demo Day", ready: false },
  { label: "Sounding Board", ready: false },
  { label: "Tools", ready: false },
] as const;

function computeTimeLeft(target: Date) {
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();

  if (diffMs <= 0) {
    return { days: 0, hours: 0, minutes: 0, past: true };
  }

  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

  return { days, hours, minutes, past: false };
}

export function CohortCountdownCard() {
  const [timeLeft, setTimeLeft] = useState(() =>
    computeTimeLeft(COHORT.startDate),
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeLeft(computeTimeLeft(COHORT.startDate));
    }, 60_000);
    return () => clearInterval(interval);
  }, []);

  const readyCount = COHORT_OFFERINGS.filter((o) => o.ready).length;

  return (
    <m.div
      {...liftHover}
      className="rounded-xl border border-primary/20 bg-primary/[0.03] p-5 space-y-5"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-primary/70">
            {COHORT.label}
          </p>
          <p className="text-sm font-medium text-foreground mt-1">
            {timeLeft.past
              ? "Cohort has started"
              : `Starts ${COHORT_START_LABEL}`}
          </p>
        </div>

        {/* Countdown */}
        {!timeLeft.past && (
          <div className="flex items-baseline gap-3 shrink-0">
            <CountdownUnit value={timeLeft.days} label="days" />
            <span className="text-muted-foreground/30 text-xs">:</span>
            <CountdownUnit value={timeLeft.hours} label="hrs" />
            <span className="text-muted-foreground/30 text-xs">:</span>
            <CountdownUnit value={timeLeft.minutes} label="min" />
          </div>
        )}
      </div>

      {/* Offerings */}
      <div className="space-y-2">
        <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
          What you get &middot; {readyCount}/{COHORT_OFFERINGS.length} live
        </p>
        <m.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="grid grid-cols-2 gap-1.5"
        >
          {COHORT_OFFERINGS.map((offering) => (
            <m.div
              key={offering.label}
              variants={staggerItem}
              className="flex items-center gap-2 py-1"
            >
              {offering.ready ? (
                <span className="text-success text-[10px]">&#9679;</span>
              ) : (
                <span className="text-muted-foreground/30 text-[10px]">
                  &#9679;
                </span>
              )}
              <span
                className={`text-xs ${
                  offering.ready
                    ? "text-foreground"
                    : "text-muted-foreground/50"
                }`}
              >
                {offering.label}
              </span>
              {!offering.ready && (
                <span className="text-[9px] text-muted-foreground/30 ml-auto">
                  soon
                </span>
              )}
            </m.div>
          ))}
        </m.div>
      </div>

      {/* CTA */}
      <Link
        href="/program"
        className="block text-center text-xs text-primary hover:text-primary/80 transition-colors no-underline pt-1"
      >
        Learn more about the program &rarr;
      </Link>
    </m.div>
  );
}

function CountdownUnit({ value, label }: { value: number; label: string }) {
  const displayValue = String(value).padStart(2, "0");

  return (
    <div className="text-center">
      <AnimatePresence mode="wait">
        <m.p
          key={displayValue}
          variants={numberFlip}
          initial="initial"
          animate="animate"
          exit="exit"
          className="text-lg font-bold text-foreground tabular-nums leading-none"
        >
          {displayValue}
        </m.p>
      </AnimatePresence>
      <p className="text-[9px] text-muted-foreground/50 uppercase tracking-wider mt-0.5">
        {label}
      </p>
    </div>
  );
}
