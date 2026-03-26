"use client";

import { m } from "framer-motion";

import { staggerContainer } from "@/lib/animations";
import type { WorkEntry } from "@/types/accelerator";

interface BuilderPulseProps {
  workEntries: WorkEntry[];
}

export function BuilderPulse({ workEntries }: BuilderPulseProps) {
  const today = new Date();
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (13 - i));
    return d.toISOString().slice(0, 10);
  });

  const entryDates = new Set(workEntries.map((e) => e.dateKey));
  const activeDays = days.filter((day) => entryDates.has(day)).length;

  return (
    <div className="mb-6">
      <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-2">
        Last 14 days
      </p>
      <m.div
        variants={staggerContainer}
        initial="initial"
        animate="animate"
        className="flex items-center gap-1.5"
        aria-label={`Builder activity: ${activeDays} of 14 days active`}
      >
        {days.map((day) => {
          const hasEntry = entryDates.has(day);
          return (
            <m.div
              key={day}
              variants={{
                initial: { opacity: 0, scale: 0.5 },
                animate: { opacity: 1, scale: 1 },
              }}
              transition={{ duration: 0.15 }}
              className={`h-3 w-3 rounded-full ${
                hasEntry ? "bg-emerald-500" : "bg-muted-foreground/15"
              }`}
            />
          );
        })}
      </m.div>
    </div>
  );
}
