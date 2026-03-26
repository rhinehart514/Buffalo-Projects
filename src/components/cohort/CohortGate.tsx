"use client";

import {
  IconUsers,
  IconRocket,
  IconTarget,
  IconBrain,
  IconMapPin,
  IconPresentation,
  IconMessages,
  IconTool,
} from "@tabler/icons-react";
import { AnimatePresence, m } from "framer-motion";
import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";

import { COHORT, COHORT_OFFERINGS } from "@/constants/cohort";
import {
  blurIn,
  staggerContainer,
  staggerItem,
  liftHover,
  numberFlip,
  butterTransition,
} from "@/lib/animations";
import { useAuthStore } from "@/stores/authStore";

interface CohortGateProps {
  children: ReactNode;
}

const OFFERING_ICONS: Record<string, ReactNode> = {
  "5-Week Shipping Cycles": <IconRocket size={16} />,
  "Accountability Partner": <IconUsers size={16} />,
  "Startup Match Finder": <IconTarget size={16} />,
  "AI Tool Training": <IconBrain size={16} />,
  "Buffalo Resources": <IconMapPin size={16} />,
  "Demo Day": <IconPresentation size={16} />,
  "Sounding Board": <IconMessages size={16} />,
  Tools: <IconTool size={16} />,
};

function computeTimeLeft(target: Date) {
  const diffMs = target.getTime() - Date.now();
  if (diffMs <= 0) {
    return { days: 0, hours: 0, minutes: 0, past: true };
  }
  return {
    days: Math.floor(diffMs / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
    minutes: Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60)),
    past: false,
  };
}

function CountdownDigit({ value, label }: { value: number; label: string }) {
  const display = String(value).padStart(2, "0");
  return (
    <div className="text-center">
      <AnimatePresence mode="wait">
        <m.p
          key={display}
          variants={numberFlip}
          initial="initial"
          animate="animate"
          exit="exit"
          className="text-3xl font-bold text-foreground tabular-nums leading-none"
        >
          {display}
        </m.p>
      </AnimatePresence>
      <p className="text-[9px] text-muted-foreground/50 uppercase tracking-wider mt-1">
        {label}
      </p>
    </div>
  );
}

function CohortPitchPage() {
  const [timeLeft, setTimeLeft] = useState(() =>
    computeTimeLeft(COHORT.startDate),
  );

  useEffect(() => {
    const interval = setInterval(
      () => setTimeLeft(computeTimeLeft(COHORT.startDate)),
      60_000,
    );
    return () => clearInterval(interval);
  }, []);

  const readyCount = COHORT_OFFERINGS.filter((o) => o.ready).length;

  return (
    <div className="flex-1 text-foreground selection:bg-primary/20">
      <div className="mx-auto max-w-3xl px-6 py-12 md:px-8 md:py-16">
        <m.div
          variants={blurIn}
          initial="initial"
          animate="animate"
          transition={butterTransition}
          className="text-center mb-12"
        >
          <p className="text-[10px] font-mono uppercase tracking-wider text-primary/70 mb-3">
            {COHORT.label}
          </p>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground">
            Build with others. Ship faster.
          </h1>
          <p className="mt-3 text-sm text-muted-foreground max-w-md mx-auto">
            5 weeks. Accountability pods. Demo day.
          </p>

          {!timeLeft.past && (
            <div className="mt-8 flex items-baseline justify-center gap-6">
              <CountdownDigit value={timeLeft.days} label="days" />
              <span className="text-muted-foreground/30 text-lg">:</span>
              <CountdownDigit value={timeLeft.hours} label="hours" />
              <span className="text-muted-foreground/30 text-lg">:</span>
              <CountdownDigit value={timeLeft.minutes} label="min" />
            </div>
          )}

          {timeLeft.past && (
            <p className="mt-6 text-sm font-medium text-primary">
              Cohort 1 is live now
            </p>
          )}
        </m.div>

        <m.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="mb-12"
        >
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-4 text-center">
            What you get &middot; {readyCount}/{COHORT_OFFERINGS.length} live
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {COHORT_OFFERINGS.map((offering) => (
              <m.div
                key={offering.label}
                variants={staggerItem}
                {...liftHover}
                className={`rounded-xl p-4 text-center ${
                  offering.ready
                    ? "border border-border bg-card"
                    : "border border-dashed border-border/50 bg-card/50 opacity-60"
                }`}
              >
                <span
                  className={`inline-block mb-2 ${
                    offering.ready ? "text-primary" : "text-muted-foreground/40"
                  }`}
                >
                  {OFFERING_ICONS[offering.label] ?? <IconRocket size={16} />}
                </span>
                <p className="text-xs font-medium text-foreground">
                  {offering.label}
                </p>
                <span
                  className={`inline-block mt-1.5 rounded-full px-2 py-0.5 text-[9px] font-medium ${
                    offering.ready
                      ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                      : "bg-secondary text-muted-foreground/50"
                  }`}
                >
                  {offering.ready ? "Live" : "Coming"}
                </span>
              </m.div>
            ))}
          </div>
        </m.div>

        <m.p
          variants={staggerItem}
          initial="initial"
          animate="animate"
          className="text-center text-xs text-muted-foreground mb-8"
        >
          Starting in Buffalo. Open everywhere.
        </m.p>

        <m.div
          variants={staggerItem}
          initial="initial"
          animate="animate"
          className="text-center space-y-3"
        >
          <Link
            href="/program"
            className="inline-block rounded-full bg-primary px-8 py-3 text-sm font-medium text-primary-foreground hover:brightness-110 transition-all no-underline"
          >
            Join Cohort 1 &rarr;
          </Link>
          <br />
          <Link
            href="/program"
            className="text-xs text-muted-foreground hover:text-foreground transition-colors no-underline"
          >
            Learn more about the program
          </Link>
        </m.div>
      </div>
    </div>
  );
}

export function CohortGate({ children }: CohortGateProps) {
  const { builderMode } = useAuthStore();

  if (builderMode === null) {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (builderMode !== "cohort") {
    return <CohortPitchPage />;
  }

  return <>{children}</>;
}
