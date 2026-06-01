"use client";

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

/**
 * PushCountdown — a floating, bottom-right marker for GTM "pushes".
 *
 * HONEST BY CONSTRUCTION. A push is only ever revealed or linked if it has a
 * REAL destination (href) and a REAL ship date (shipAtIso). There is no
 * cadence/anchor synthesis and no fabricated "just dropped" reveal: the
 * component renders exactly one of three states from real data —
 *
 *   1. A real FUTURE push exists  → live countdown to it (rolling digits).
 *   2. Only real SHIPPED pushes   → calm "Latest push →" link to the newest.
 *   3. No real pushes at all       → renders null.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * PUSHES — add real upcoming pushes here: { title, href, shipAtIso }
 *
 *   - title:     what shipped / will ship (no "TBA", no placeholders)
 *   - href:      a REAL destination that exists today (e.g. "/events")
 *   - shipAtIso: a REAL ISO timestamp. Future date = countdown target.
 *                Past date = already shipped (shown as "Latest push").
 *
 * Do NOT add an entry without a real href + real date. An entry with a
 * future date and a real href becomes a live countdown; until the founder
 * supplies the next push's title + date + link, the newest SHIPPED push is
 * surfaced as the latest. No fake future clock is ever invented.
 * ─────────────────────────────────────────────────────────────────────────
 */
type Push = { title: string; href: string; shipAtIso: string };

const PUSHES: Push[] = [
  // The Buffalo events map — already live at /events (real shipped artifact).
  {
    title: "The Buffalo events map",
    href: "/events",
    shipAtIso: "2026-05-31T00:00:00-04:00",
  },
];

function pushMs(p: Push): number {
  const t = new Date(p.shipAtIso).getTime();
  return Number.isNaN(t) ? Number.NaN : t;
}

// Earliest real push strictly in the future (real href + valid future date).
function nextFuturePush(now: number): Push | null {
  return (
    PUSHES.filter((p) => p.href && !Number.isNaN(pushMs(p)) && pushMs(p) > now)
      .sort((a, b) => pushMs(a) - pushMs(b))[0] ?? null
  );
}

// Most recent real push already shipped (real href + valid past/now date).
function latestShippedPush(now: number): Push | null {
  return (
    PUSHES.filter((p) => p.href && !Number.isNaN(pushMs(p)) && pushMs(p) <= now)
      .sort((a, b) => pushMs(b) - pushMs(a))[0] ?? null
  );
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
  // null = not yet measured (SSR-safe; nothing rendered until a client tick).
  const [now, setNow] = useState<number | null>(null);
  const [hovered, setHovered] = useState(false);

  // A live future push exists → countdown. Otherwise → calm latest-shipped.
  const future = now === null ? null : nextFuturePush(now);
  const latest = now === null ? null : latestShippedPush(now);

  useEffect(() => {
    setNow(Date.now());
    // Only tick once per second while a real future countdown is running.
    const id = setInterval(() => {
      setNow((prev) => {
        const t = Date.now();
        if (prev !== null && !nextFuturePush(prev)) {
          // No live countdown — no need to keep re-rendering every second.
          clearInterval(id);
          return prev;
        }
        return t;
      });
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // Nothing real to show yet, or no real pushes at all → render nothing.
  if (now === null) {
    return null;
  }
  if (!future && !latest) {
    return null;
  }

  const remaining = future ? Math.max(0, pushMs(future) - now) : 0;
  const { d, h, m: mins, s } = parts(remaining);
  const animate = Boolean(future) && !reduce;

  return (
    <m.div
      initial={reduce ? false : { opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: EASE, delay: 0.4 }}
      className="fixed bottom-5 right-5 z-40 hidden sm:block"
    >
      <div
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className="flex flex-col gap-2.5 rounded-xl border border-border bg-card/80 px-4 py-3 shadow-xl shadow-black/40 backdrop-blur-md transition-colors duration-300 hover:border-border-hover"
      >
        {future ? (
          // ── State 1: real future push → live countdown ─────────────────
          <m.div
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
                  {future.title}
                </m.p>
              )}
            </AnimatePresence>

            <div>
              <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-foreground-secondary">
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
        ) : (
          // ── State 2: no future push → calm latest shipped push ─────────
          <div className="flex max-w-[230px] flex-col gap-1.5">
            <div>
              <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-foreground-secondary">
                Latest push
              </span>
            </div>
            <div className="text-[15px] font-semibold leading-tight text-foreground">
              {latest!.title}
            </div>
            <a
              href={latest!.href}
              className="font-mono text-[11px] text-success underline-offset-2 hover:underline"
            >
              see it →
            </a>
          </div>
        )}
      </div>
    </m.div>
  );
}
