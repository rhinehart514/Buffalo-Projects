"use client";

/**
 * /design — live motion demos.
 *
 * Easing curves, springs, and durations are imported from the canonical
 * motion source (src/lib/animations.ts), so the printed values and the
 * rendered motion always match what ships. Demos run only on an explicit
 * replay — motion communicates state change, so nothing here loops.
 */

import { m, type Transition } from "framer-motion";
import { useState } from "react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui-next";
import {
  EASE,
  SPRING,
  butterTransition,
  cardTransition,
  hoverTransition,
  microTransition,
  modalExitTransition,
  modalTransition,
} from "@/lib/animations";

function durationMs(transition: Transition): string {
  const seconds = (transition as { duration?: number }).duration ?? 0;
  return `${Math.round(seconds * 1000)}ms`;
}

const EASING_ROWS = [
  {
    name: "out",
    value: EASE.out,
    role: "Entering elements — aggressive deceleration",
  },
  { name: "in", value: EASE.in, role: "Elements leaving" },
  { name: "inOut", value: EASE.inOut, role: "Repositioning" },
  { name: "gentle", value: EASE.gentle, role: "Smooth arrival, no overshoot" },
  {
    name: "spring",
    value: EASE.spring,
    role: "Single-bounce approximation — use sparingly",
  },
] as const;

const SPRING_ROWS = [
  {
    name: "default",
    value: SPRING.default,
    role: "Standard spring — settles cleanly, no bounce",
  },
  { name: "gentle", value: SPRING.gentle, role: "Slower, for longer content" },
  { name: "snappy", value: SPRING.snappy, role: "Gesture-driven interactions" },
  {
    name: "bouncy",
    value: SPRING.bouncy,
    role: "Subtle overshoot — success states only",
  },
] as const;

const DURATION_ROWS = [
  { name: "micro", transition: microTransition, role: "Micro interactions" },
  { name: "hover", transition: hoverTransition, role: "Hover states" },
  {
    name: "modalExit",
    transition: modalExitTransition,
    role: "Modal exit — faster, ease-in",
  },
  {
    name: "card",
    transition: cardTransition,
    role: "Card and element entrances",
  },
  {
    name: "butter",
    transition: butterTransition,
    role: "Primary page and section transitions",
  },
  { name: "modal", transition: modalTransition, role: "Modal entrances" },
] as const;

function MonoValue({ children }: { children: ReactNode }) {
  return (
    <code className="font-mono text-[11px] leading-4 text-foreground-secondary">
      {children}
    </code>
  );
}

export function MotionDemos() {
  const [runId, setRunId] = useState(0);

  return (
    <div className="space-y-8">
      <p className="max-w-[65ch] text-sm leading-relaxed text-foreground-secondary">
        Motion follows Apple&apos;s fluid-interface timing: duration scales with
        spatial complexity, entrances decelerate hard, and there is no bounce by
        default — springs settle cleanly, with overshoot reserved for real
        success states. Nothing pulses, nothing loops; the demos below run once
        per replay.
      </p>

      <div>
        <div className="flex items-center justify-between gap-4">
          <p className="eyebrow-strong">Easing curves</p>
          <Button
            variant="secondary"
            size="xs"
            onClick={() => setRunId((id) => id + 1)}
          >
            Replay
          </Button>
        </div>
        <div className="mt-3 divide-y divide-border/60">
          {EASING_ROWS.map((row) => (
            <div
              key={row.name}
              className="grid gap-2 py-3 sm:grid-cols-[200px_minmax(0,1fr)] sm:items-center sm:gap-6"
            >
              <div>
                <p className="text-sm text-foreground">{row.name}</p>
                <MonoValue>cubic-bezier({row.value.join(", ")})</MonoValue>
              </div>
              <div className="min-w-0">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-border/60">
                  <m.div
                    key={`${row.name}-${runId}`}
                    initial={runId === 0 ? false : { scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.9, ease: row.value }}
                    className="h-full w-full origin-left rounded-full bg-success/80"
                  />
                </div>
                <p className="mt-1.5 text-xs text-foreground-secondary">
                  {row.role}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <p className="eyebrow-strong">Springs</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {SPRING_ROWS.map((row) => (
            <div
              key={row.name}
              className="rounded-card border border-border bg-card p-4"
            >
              <div className="flex h-14 items-end">
                <m.div
                  key={`${row.name}-${runId}`}
                  initial={runId === 0 ? false : { y: -32, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={row.value}
                  className="h-8 w-8 rounded-md border border-border bg-muted"
                />
              </div>
              <p className="mt-3 text-sm text-foreground">{row.name}</p>
              <MonoValue>
                stiffness {row.value.stiffness} · damping {row.value.damping} ·
                mass {row.value.mass}
              </MonoValue>
              <p className="mt-1 text-xs text-foreground-secondary">
                {row.role}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div>
        <p className="eyebrow-strong">Durations</p>
        <div className="mt-3 divide-y divide-border/60">
          {DURATION_ROWS.map((row) => (
            <div
              key={row.name}
              className="flex items-baseline justify-between gap-4 py-2.5"
            >
              <div className="flex items-baseline gap-3">
                <span className="w-24 shrink-0">
                  <MonoValue>{row.name}</MonoValue>
                </span>
                <span className="text-xs text-foreground-secondary">
                  {row.role}
                </span>
              </div>
              <MonoValue>{durationMs(row.transition)}</MonoValue>
            </div>
          ))}
        </div>
        <p className="mt-3 max-w-[65ch] text-xs leading-relaxed text-foreground-secondary">
          Everything interactive lives between 150ms and 350ms. Loading states
          are deterministic and tied to real blocking work — never an ambient
          animation implying activity that is not happening.
        </p>
      </div>
    </div>
  );
}
