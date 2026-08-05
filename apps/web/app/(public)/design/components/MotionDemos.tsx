"use client";

/**
 * /design — live motion demos.
 *
 * Easing curves, springs, and durations are imported from the canonical
 * motion source (src/lib/animations.ts), so the printed values and the
 * rendered motion always match what ships. Demos run only on an explicit
 * replay — motion communicates state change, so nothing here loops.
 */

import {
  AnimatePresence,
  MotionConfig,
  m,
  useReducedMotion,
  type Transition,
} from "framer-motion";
import { useState } from "react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui";
import { ArrowUpDown, Sparkles } from "@/icons";
import {
  EASE,
  MOTION,
  SPRING,
  butterTransition,
  cardTransition,
  emphasize,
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

// ─── Reduced-motion preview ──────────────────────────────────────────────────
// A LOCAL toggle that swaps the demos below to their reduced-motion path via a
// scoped MotionConfig — it overrides only this subtree, never the visitor's OS
// setting. useReducedMotion() inside reads this context, so the demos answer it
// exactly the way the shipped surfaces do.

function ReducedMotionPreview({
  reduced,
  onChange,
  children,
}: {
  reduced: boolean;
  onChange: (next: boolean) => void;
  children: ReactNode;
}) {
  return (
    <MotionConfig reducedMotion={reduced ? "always" : "user"}>
      <div className="flex items-center justify-between gap-4 rounded-card border border-border bg-card/40 px-3 py-2">
        <p className="text-xs text-foreground-secondary">
          Preview reduced motion{" "}
          <span className="text-foreground-tertiary">
            (scoped to this block — not your OS)
          </span>
        </p>
        <Button
          variant={reduced ? "primary" : "secondary"}
          size="xs"
          aria-pressed={reduced}
          onClick={() => onChange(!reduced)}
        >
          {reduced ? "Reduced: on" : "Reduced: off"}
        </Button>
      </div>
      {children}
    </MotionConfig>
  );
}

// ─── Intent token demos ──────────────────────────────────────────────────────
// One live, replayable demo per intent token, driven THROUGH the shared tokens
// (MOTION.*.resolve(reduce) / emphasize), so the printed name maps to felt
// motion. Each remounts on replay; nothing loops.

type IntentName = keyof typeof MOTION;

const INTENT_ROWS: {
  name: IntentName;
  role: string;
}[] = [
  { name: "enter", role: "Content arrives — short travel, decelerate, rest." },
  { name: "exit", role: "Content leaves — faster, accelerate away." },
  { name: "move", role: "Reposition / reflow on a value change." },
  { name: "settle", role: "A value lands straight to its true place." },
  {
    name: "emphasize",
    role: "TRUE SUCCESS ONLY — the single bouncy spring, rare.",
  },
];

function IntentSwatch({ name, runId }: { name: IntentName; runId: number }) {
  const reduce = useReducedMotion() ?? false;
  const variants = MOTION[name].resolve(reduce);
  // `exit` is felt on unmount, so wrap it in AnimatePresence keyed by runId.
  if (name === "exit") {
    return (
      <div className="flex h-10 items-center">
        <AnimatePresence mode="wait">
          <m.div
            key={runId}
            variants={variants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="h-7 w-20 rounded-md border border-border bg-muted"
          />
        </AnimatePresence>
      </div>
    );
  }
  return (
    <div className="flex h-10 items-center">
      <m.div
        key={runId}
        variants={variants}
        initial={runId === 0 ? false : "initial"}
        animate="animate"
        className={
          name === "emphasize"
            ? "flex h-7 items-center gap-1.5 rounded-md border border-success/40 bg-success/10 px-2.5 text-[12px] font-medium text-foreground"
            : "h-7 w-20 rounded-md border border-border bg-muted"
        }
      >
        {name === "emphasize" ? (
          <>
            <Sparkles
              className="size-3.5 text-success"
              strokeWidth={2}
              aria-hidden
            />
            Done
          </>
        ) : null}
      </m.div>
    </div>
  );
}

function IntentTokenDemos() {
  const [runId, setRunId] = useState(0);
  const [reduced, setReduced] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <p className="eyebrow-strong">Intent tokens</p>
        <Button
          variant="secondary"
          size="xs"
          onClick={() => setRunId((id) => id + 1)}
        >
          Replay
        </Button>
      </div>
      <p className="max-w-[65ch] text-[13px] leading-relaxed text-foreground-secondary">
        The five authored tokens, each as one live, replayable demo. Every demo
        is driven through <MonoValue>MOTION.[name].resolve(reduce)</MonoValue>{" "}
        (or <MonoValue>emphasize</MonoValue>), so the name you read maps to the
        motion you feel — and to exactly what ships.
      </p>
      <ReducedMotionPreview reduced={reduced} onChange={setReduced}>
        <div className="mt-3 divide-y divide-border/60">
          {INTENT_ROWS.map((row) => (
            <div
              key={row.name}
              className="grid gap-2 py-3 sm:grid-cols-[200px_minmax(0,1fr)] sm:items-center sm:gap-6"
            >
              <div>
                <p className="text-sm text-foreground">{row.name}</p>
                <p className="mt-0.5 text-xs text-foreground-secondary">
                  {row.role}
                </p>
              </div>
              <div className="min-w-0">
                <IntentSwatch name={row.name} runId={runId} />
              </div>
            </div>
          ))}
        </div>
      </ReducedMotionPreview>
    </div>
  );
}

// ─── Isolated "true success" + "reorder" demos ───────────────────────────────

function TrueSuccessDemo() {
  const [runId, setRunId] = useState(0);
  const reduce = useReducedMotion() ?? false;
  return (
    <div className="rounded-card border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-foreground">emphasize · true success</p>
          <p className="mt-0.5 max-w-[40ch] text-xs text-foreground-secondary">
            The one bouncy spring, isolated. Fires on a vouch confirmed, a
            CLI/login connect, an invite accepted — nowhere else.
          </p>
        </div>
        <Button
          variant="secondary"
          size="xs"
          onClick={() => setRunId((id) => id + 1)}
        >
          Replay
        </Button>
      </div>
      <div className="mt-4 flex h-12 items-center">
        <m.div
          key={runId}
          variants={emphasize.resolve(reduce)}
          initial={runId === 0 ? false : "initial"}
          animate="animate"
          className="inline-flex items-center gap-2 rounded-control border border-success/40 bg-success/10 px-3 py-1.5 text-[13px] font-medium text-foreground"
        >
          <Sparkles
            className="size-4 text-success"
            strokeWidth={2}
            aria-hidden
          />
          Connected
        </m.div>
      </div>
    </div>
  );
}

const REORDER_ITEMS = [
  { id: "a", label: "Shipped the JSON twin" },
  { id: "b", label: "Wired GitHub OAuth" },
  { id: "c", label: "Reconciled the Row engine" },
];

function ReorderDemo() {
  const [order, setOrder] = useState(REORDER_ITEMS);
  const [pass, setPass] = useState(0);
  const reduce = useReducedMotion() ?? false;
  const variants = MOTION.move.resolve(reduce);
  const shuffle = () => {
    setOrder((cur) => {
      const next = [...cur];
      const first = next.shift();
      if (first) {
        next.push(first);
      }
      return next;
    });
    setPass((p) => p + 1);
  };
  return (
    <div className="rounded-card border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-foreground">move · reorder</p>
          <p className="mt-0.5 max-w-[40ch] text-xs text-foreground-secondary">
            Reflow on a list reorder. Rows resettle into the new order with the{" "}
            <MonoValue>move</MonoValue> curve — no flicker, no jump.
          </p>
        </div>
        <Button variant="secondary" size="xs" onClick={shuffle}>
          <ArrowUpDown className="size-3.5" aria-hidden />
          Reorder
        </Button>
      </div>
      {/* Re-mount the stack each reorder so rows resettle through the `move`
          token. (LazyMotion ships domAnimation only — no `layout` features —
          so the reflow is expressed as a staggered re-settle, not FLIP.) */}
      <m.ul
        key={pass}
        initial="initial"
        animate="animate"
        transition={{ staggerChildren: reduce ? 0 : 0.05 }}
        className="mt-4 space-y-1.5"
      >
        {order.map((item) => (
          <m.li
            key={item.id}
            variants={variants}
            className="rounded-control border border-border bg-muted/40 px-3 py-2 text-[13px] text-foreground"
          >
            {item.label}
          </m.li>
        ))}
      </m.ul>
    </div>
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

      <IntentTokenDemos />

      <div className="grid gap-4 sm:grid-cols-2">
        <TrueSuccessDemo />
        <ReorderDemo />
      </div>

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
