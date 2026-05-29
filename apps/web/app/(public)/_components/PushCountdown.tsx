"use client";

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

/**
 * PushCountdown — a floating, bottom-right countdown to the next GTM "push".
 *
 * Pushes ship on a continuous cadence, so this is NOT a one-time launch
 * timer: it computes the next push from a cadence + anchor and re-rolls
 * forever. When the timer crosses zero it RELEASES the next push — the card
 * flips to a "just dropped" reveal, holds, then rolls to the one after.
 *
 * Motion: Apple-style rolling digits (a changed digit slides up/out while
 * the next rises from below). Honors prefers-reduced-motion.
 *
 * ⚠️ PLACEHOLDER DATA — set the cadence, anchor, and the real drops below.
 * The reveal mechanic is client-only (a tease): each cycle surfaces the next
 * entry in PUSHES. Wiring real released artifacts is the push system proper,
 * out of scope until greenlit.
 */
const PUSH = {
  anchorIso: "2026-05-30T17:00:00-04:00", // a known push moment (placeholder)
  cadenceMs: 7 * 24 * 60 * 60 * 1000, // weekly (placeholder)
};

// One entry per cadence cycle, in order. The countdown reveals the next one
// when it hits zero, then advances. Loops if it runs past the end.
const PUSHES: { title: string; href?: string }[] = [
  { title: "The Buffalo events map" }, // placeholder — the teased next push
  { title: "Push 02 — TBA" },
  { title: "Push 03 — TBA" },
];

const REVEAL_MS = 7000; // how long the "just dropped" reveal holds

function anchorMs() {
  const a = new Date(PUSH.anchorIso).getTime();
  return Number.isNaN(a) ? Date.now() : a;
}

// The next push timestamp strictly after `now`.
function nextPushAt(now: number): number {
  const anchor = anchorMs();
  if (anchor > now) {
    return anchor;
  }
  const cycles = Math.floor((now - anchor) / PUSH.cadenceMs) + 1;
  return anchor + cycles * PUSH.cadenceMs;
}

// Which drop a given push-timestamp corresponds to (loops over PUSHES).
function pushForTarget(target: number) {
  const i = Math.round((target - anchorMs()) / PUSH.cadenceMs);
  const idx = ((i % PUSHES.length) + PUSHES.length) % PUSHES.length;
  return PUSHES[idx]!;
}

function parts(ms: number) {
  const c = Math.max(0, ms);
  return {
    d: Math.floor(c / 86_400_000),
    h: Math.floor((c % 86_400_000) / 3_600_000),
    m: Math.floor((c % 3_600_000) / 60_000),
    s: Math.floor((c % 60_000) / 1000),
  };
}

const pad = (n: number) => String(n).padStart(2, "0");
const SPRING = {
  type: "spring" as const,
  stiffness: 420,
  damping: 34,
  mass: 0.7,
};
const EASE = [0.16, 1, 0.3, 1] as const;

function RollDigit({ char, animate }: { char: string; animate: boolean }) {
  return (
    <span
      className="relative inline-block overflow-hidden text-center tabular-nums"
      style={{ height: "1.06em", width: "0.62em" }}
    >
      {animate ? (
        <AnimatePresence initial={false} mode="popLayout">
          <m.span
            key={char}
            initial={{ y: "110%", opacity: 0 }}
            animate={{ y: "0%", opacity: 1 }}
            exit={{ y: "-110%", opacity: 0 }}
            transition={SPRING}
            className="absolute inset-0 flex items-center justify-center"
          >
            {char}
          </m.span>
        </AnimatePresence>
      ) : (
        <span className="absolute inset-0 flex items-center justify-center">
          {char}
        </span>
      )}
    </span>
  );
}

function Field({
  value,
  unit,
  animate,
}: {
  value: string;
  unit: string;
  animate: boolean;
}) {
  return (
    <div className="flex flex-col items-center">
      <span className="flex font-mono text-[22px] font-semibold leading-none text-foreground">
        {value.split("").map((c, i) => (
          <RollDigit key={i} char={c} animate={animate} />
        ))}
      </span>
      <span className="mt-1.5 font-mono text-[8px] uppercase tracking-[0.18em] text-foreground/40">
        {unit}
      </span>
    </div>
  );
}

function Sep() {
  return (
    <span className="pb-3.5 font-mono text-[16px] leading-none text-foreground/20">
      :
    </span>
  );
}

export function PushCountdown() {
  const reduce = useReducedMotion();
  const [remaining, setRemaining] = useState<number | null>(null);
  const [released, setReleased] = useState<{
    title: string;
    href?: string;
  } | null>(null);
  const [hovered, setHovered] = useState(false);
  const targetRef = useRef<number | null>(null);
  const clearRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    targetRef.current = nextPushAt(Date.now());

    const tick = () => {
      const now = Date.now();
      let target = targetRef.current ?? nextPushAt(now);

      // Crossed zero → release this push, then roll to the next.
      if (now >= target) {
        const dropped = pushForTarget(target);
        setReleased(dropped);
        if (clearRef.current) {
          clearTimeout(clearRef.current);
        }
        clearRef.current = setTimeout(() => setReleased(null), REVEAL_MS);
        target = nextPushAt(now);
        targetRef.current = target;
      }
      setRemaining(target - now);
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => {
      clearInterval(id);
      if (clearRef.current) {
        clearTimeout(clearRef.current);
      }
    };
  }, []);

  const { d, h, m: mins, s } = parts(remaining ?? 0);
  const ready = remaining !== null;
  const animate = ready && !reduce;

  return (
    <m.div
      initial={reduce ? false : { opacity: 0, y: 24 }}
      animate={{ opacity: ready ? 1 : 0, y: 0 }}
      transition={{ duration: 0.6, ease: EASE, delay: 0.4 }}
      className="fixed bottom-5 right-5 z-40 hidden sm:block"
    >
      <div
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className={`flex flex-col gap-2.5 rounded-xl border bg-card/80 px-4 py-3 shadow-xl shadow-black/40 backdrop-blur-md transition-colors duration-300 ${
          released
            ? "border-success/40"
            : "border-border hover:border-border-hover"
        }`}
      >
        <AnimatePresence mode="wait">
          {released ? (
            // ── Release reveal: a push just dropped ──────────────────────
            <m.div
              key="dropped"
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.4, ease: EASE }}
              className="flex max-w-[230px] flex-col gap-1.5"
            >
              <div className="flex items-center gap-2">
                <span className="relative flex size-1.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-success/70" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-success" />
                </span>
                <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-success">
                  Just dropped
                </span>
              </div>
              <div className="text-[15px] font-semibold leading-tight text-foreground">
                {released.title}
              </div>
              {released.href && (
                <a
                  href={released.href}
                  className="font-mono text-[11px] text-success underline-offset-2 hover:underline"
                >
                  see it →
                </a>
              )}
            </m.div>
          ) : (
            // ── Countdown ────────────────────────────────────────────────
            <m.div
              key="counting"
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col gap-2.5"
            >
              <AnimatePresence initial={false}>
                {hovered && (
                  <m.p
                    initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                    animate={{ opacity: 1, height: "auto", marginBottom: 2 }}
                    exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                    transition={{ duration: 0.32, ease: EASE }}
                    className="max-w-[228px] overflow-hidden text-[12.5px] leading-snug text-foreground-secondary"
                  >
                    about time we did something with events around here, right?
                  </m.p>
                )}
              </AnimatePresence>

              <div className="flex items-center gap-2">
                <span className="relative flex size-1.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-success/70" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-success" />
                </span>
                <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-success">
                  Next push
                </span>
              </div>
              <div className="flex items-end gap-2">
                <Field value={pad(d)} unit="days" animate={animate} />
                <Sep />
                <Field value={pad(h)} unit="hrs" animate={animate} />
                <Sep />
                <Field value={pad(mins)} unit="min" animate={animate} />
                <Sep />
                <Field value={pad(s)} unit="sec" animate={animate} />
              </div>
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </m.div>
  );
}
