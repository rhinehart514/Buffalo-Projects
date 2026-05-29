"use client";

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * LandingWorkDemo — the film, on the page.
 *
 * Left: a Claude Code–style terminal where the builder's copilot calls the
 * Buffalo MCP tools. Right: the /b/ work page populating itself in sync.
 * The whole point of the product, shown instead of told: you talk to your
 * copilot, you don't touch a form, and the page keeps itself current.
 *
 * Self-contained marketing illustration — NOT a live profile (honors the
 * no-public-browse rule). Loops ~14s. Under prefers-reduced-motion it renders
 * the final, fully-populated "shipped to the push" state with no animation.
 *
 * Colors come only from semantic tokens: `success` is brand blue (live/done),
 * `warning` is amber (category tag). No hardcoded hex — survives lint:colors.
 */

const EASE = [0.16, 1, 0.3, 1] as const;

const PROMPT_1 =
  "I just shipped a ride-share matcher at the hackathon — add it to my Buffalo page.";
const PROMPT_2 = "ship it to this week’s drop.";

// Discrete timeline. Each entry advances `step` at its cumulative offset (ms).
// Steps gate what the terminal and the work page show.
const STEPS = [
  { at: 0, step: 0 }, // mcp connected · prompt 1 starts typing
  { at: 2600, step: 1 }, // prompt sent · "Logging…"
  { at: 3200, step: 2 }, // draft_project running
  { at: 4400, step: 3 }, // draft_project done · project appears
  { at: 5000, step: 4 }, // save_work running
  { at: 6000, step: 5 }, // save_work done · evidence appears
  { at: 6600, step: 6 }, // log_milestone running
  { at: 7700, step: 7 }, // log_milestone done · milestone + "page updated"
  { at: 9400, step: 8 }, // dwell on the live page
  { at: 10200, step: 9 }, // "ship to push" prompt · running
  { at: 11600, step: 10 }, // in-the-push: banner + traction tiles surface
  { at: 15400, step: 0 }, // loop
] as const;

const FINAL_STEP = 10;

function useDemoClock(enabled: boolean) {
  const [step, setStep] = useState(enabled ? 0 : FINAL_STEP);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    if (!enabled) {
      setStep(FINAL_STEP);
      return;
    }
    let cancelled = false;
    const run = () => {
      timers.current.forEach(clearTimeout);
      timers.current = STEPS.map(({ at, step: s }) =>
        setTimeout(() => {
          if (cancelled) {
            return;
          }
          setStep(s);
          if (at === STEPS[STEPS.length - 1]!.at) {
            // looped back to 0 — restart the chain
            run();
          }
        }, at),
      );
    };
    run();
    return () => {
      cancelled = true;
      timers.current.forEach(clearTimeout);
    };
  }, [enabled]);

  return step;
}

// Typewriter for the prompt — only runs while its step is active.
function useTypewriter(text: string, active: boolean, cps = 42) {
  const [n, setN] = useState(active ? 0 : text.length);
  useEffect(() => {
    if (!active) {
      setN(text.length);
      return;
    }
    setN(0);
    const id = setInterval(() => {
      setN((prev) => {
        if (prev >= text.length) {
          clearInterval(id);
          return prev;
        }
        return prev + 1;
      });
    }, 1000 / cps);
    return () => clearInterval(id);
  }, [text, active, cps]);
  return text.slice(0, n);
}

function Dot({ pulse = false }: { pulse?: boolean }) {
  return (
    <span className="relative flex size-1.5">
      {pulse && (
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-success/70" />
      )}
      <span className="relative inline-flex size-1.5 rounded-full bg-success" />
    </span>
  );
}

function ToolCard({
  name,
  state,
  rows,
  slash = false,
}: {
  name: string;
  state: "running" | "done";
  rows: { k?: string; v: string; strong?: boolean }[];
  slash?: boolean;
}) {
  const done = state === "done";
  return (
    <m.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: EASE }}
      className={`rounded-lg border px-3 py-2.5 transition-colors duration-300 ${
        done
          ? "border-success/30 bg-success/[0.07]"
          : "border-border bg-background/60"
      }`}
    >
      <div className="flex items-center gap-2">
        <span
          className={`w-3 text-center text-[11px] ${done ? "text-success" : "text-foreground-secondary"}`}
        >
          {done ? "✓" : "⋮"}
        </span>
        {slash && <span className="font-mono text-[12px] text-warning">/</span>}
        <span className="font-mono text-[12px] font-medium text-foreground">
          {name}
        </span>
        <span className="flex-1" />
        <span
          className={`font-mono text-[9px] uppercase tracking-[0.12em] ${done ? "text-success" : "text-foreground-secondary/70"}`}
        >
          {done ? "done" : "running"}
        </span>
      </div>
      {rows.length > 0 && (
        <div className="mt-1.5 grid gap-0.5 pl-5">
          {rows.map((r, i) => (
            <div
              key={i}
              className="flex gap-2 font-mono text-[11px] leading-relaxed"
            >
              <span className="min-w-[52px] text-foreground/35">{r.k}</span>
              <span
                className={r.strong ? "text-foreground" : "text-foreground/55"}
              >
                {r.v}
              </span>
            </div>
          ))}
        </div>
      )}
    </m.div>
  );
}

function Terminal({ step }: { step: number }) {
  const typed1 = useTypewriter(PROMPT_1, step === 0);
  const typed2 = useTypewriter(PROMPT_2, step === 9);

  return (
    <div className="flex h-full flex-col bg-card">
      {/* title bar */}
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-border bg-background/50 px-3.5 font-mono text-[11px] text-foreground-secondary">
        <span className="text-success">✻</span>
        <span>claude code</span>
        <span className="flex-1" />
        <span className="text-foreground/40">buffalo mcp</span>
        <Dot pulse />
      </div>

      {/* conversation — bottom anchored */}
      <div className="flex flex-1 flex-col justify-end gap-1.5 overflow-hidden p-3.5 font-mono text-[12px] leading-relaxed">
        <div className="text-[11px] text-foreground/40">
          <span className="text-success">buffalo</span> mcp connected · 3 tools
          available
        </div>

        {/* prompt 1 */}
        <div className="flex gap-2">
          <span className="text-success">&gt;</span>
          <span className="flex-1 text-pretty text-foreground">
            {step === 0 ? typed1 : PROMPT_1}
            {step === 0 && typed1.length < PROMPT_1.length && (
              <span className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 animate-pulse bg-success" />
            )}
          </span>
        </div>

        {step >= 1 && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-[11px] text-foreground/40"
          >
            Logging your work to{" "}
            <span className="text-foreground-secondary">/b/zachbenson</span>…
          </m.div>
        )}

        {step >= 2 && (
          <ToolCard
            name="buffalo.draft_project"
            state={step >= 3 ? "done" : "running"}
            rows={[
              { k: "title", v: '"RideMatch"', strong: true },
              {
                k: "summary",
                v: "real-time ride-share matcher · <200ms pairing",
              },
            ]}
          />
        )}
        {step >= 4 && (
          <ToolCard
            name="buffalo.save_work"
            state={step >= 5 ? "done" : "running"}
            rows={[
              { k: "evidence", v: "github.com/zb/ridematch" },
              { k: "", v: "devpost.com/ridematch — demo" },
            ]}
          />
        )}
        {step >= 6 && (
          <ToolCard
            name="buffalo.log_milestone"
            state={step >= 7 ? "done" : "running"}
            rows={[
              { k: "event", v: "Shipped MVP — 1st place, Mobility" },
              { k: "where", v: "HackBuffalo ’26 · 36h build" },
            ]}
          />
        )}
        {step >= 7 && step < 9 && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-[11px] text-success"
          >
            ✓ page updated · 1 project, 2 links, 1 milestone
          </m.div>
        )}

        {/* prompt 2 — ship to the next push */}
        {step >= 9 && (
          <div className="mt-1 flex gap-2">
            <span className="text-success">&gt;</span>
            <span className="flex-1 text-foreground">
              {step === 9 ? typed2 : PROMPT_2}
              {step === 9 && typed2.length < PROMPT_2.length && (
                <span className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 animate-pulse bg-success" />
              )}
            </span>
          </div>
        )}
        {step >= 9 && typed2.length >= PROMPT_2.length && (
          <ToolCard
            name="buffalo:ship-to-push"
            slash
            state={step >= 10 ? "done" : "running"}
            rows={[]}
          />
        )}
      </div>
    </div>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="rounded border border-border px-2 py-1 font-mono text-[10px] text-foreground-secondary">
      {children}
    </span>
  );
}

function Metric({ value, label }: { value: string; label: string }) {
  return (
    <m.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE }}
      className="rounded-md border border-border bg-background/50 px-2.5 py-2"
    >
      <div className="text-[15px] font-semibold leading-none text-success">
        {value}
      </div>
      <div className="mt-1 text-[9px] leading-tight text-foreground/45">
        {label}
      </div>
    </m.div>
  );
}

function WorkPanel({ step }: { step: number }) {
  const inPush = step >= 10;
  const hasProject = step >= 3;
  const scrollRef = useRef<HTMLDivElement>(null);

  // The film's camera: pan down to the milestone + "auto-updated" footer as
  // the page builds itself (steps 7–8), then snap back to the top so the
  // in-the-push banner lands (steps 9+). Otherwise rest at the top.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) {
      return;
    }
    const top = step === 7 || step === 8 ? el.scrollHeight : 0;
    el.scrollTo({ top, behavior: "smooth" });
  }, [step]);

  return (
    <div className="flex h-full flex-col bg-background">
      {/* browser chrome */}
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-border bg-card/40 px-3.5">
        <span className="font-mono text-[11px] text-foreground/40">🔒</span>
        <span className="truncate font-mono text-[11px] text-foreground-secondary">
          buffaloprojects.com
          <span className="text-foreground">/b/zachbenson</span>
        </span>
        <span className="flex-1" />
        <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-success">
          <Dot pulse /> Live
        </span>
      </div>

      <div
        ref={scrollRef}
        className="scrollbar-hide flex-1 overflow-hidden p-4"
      >
        {/* in-the-next-push banner */}
        <AnimatePresence>
          {inPush && (
            <m.div
              initial={{ opacity: 0, height: 0, marginBottom: 0 }}
              animate={{ opacity: 1, height: "auto", marginBottom: 12 }}
              transition={{ duration: 0.4, ease: EASE }}
              className="flex items-center justify-between gap-2 overflow-hidden rounded-md border border-success/30 bg-success/[0.07] px-3 py-2"
            >
              <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-success">
                ✓ In this week’s drop
              </span>
              <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-foreground-secondary">
                Buffalo · on the map
              </span>
            </m.div>
          )}
        </AnimatePresence>

        {/* identity */}
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded border border-border bg-card text-[13px] font-semibold text-foreground">
            ZB
          </div>
          <div className="min-w-0">
            <div className="text-[15px] font-semibold leading-tight text-foreground">
              Zach Benson
            </div>
            <div className="font-mono text-[10px] text-foreground-secondary">
              Builder · Buffalo, NY
            </div>
          </div>
        </div>
        <p className="mt-2 text-[11px] leading-snug text-foreground-secondary">
          CS @ UB. I build at hackathons and ship the weird ideas. Mostly
          real-time systems lately.
        </p>

        {/* work */}
        <AnimatePresence>
          {hasProject && (
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE }}
              className="mt-4"
            >
              <div className="mb-2 font-mono text-[9px] uppercase tracking-[0.16em] text-foreground/40">
                Work 01
              </div>
              <div className="rounded-lg border border-border bg-card/40 p-3">
                <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-warning">
                  Hackathon Project
                </div>
                <div className="mt-1 text-[16px] font-semibold text-foreground">
                  RideMatch
                </div>
                <p className="mt-1 text-[11px] leading-snug text-foreground-secondary">
                  A live matching engine that pairs riders heading the same way
                  in under 200&nbsp;ms. Built solo at HackBuffalo ’26 in 36
                  hours.
                </p>

                {/* traction tiles — surfaced when shipped to the push */}
                <AnimatePresence>
                  {inPush && (
                    <m.div
                      initial={{ opacity: 0, height: 0, marginTop: 0 }}
                      animate={{ opacity: 1, height: "auto", marginTop: 10 }}
                      transition={{ duration: 0.4, ease: EASE }}
                      className="grid grid-cols-3 gap-1.5 overflow-hidden"
                    >
                      <Metric value="<200ms" label="match latency" />
                      <Metric value="1,200" label="riders simulated" />
                      <Metric value="1st / 48" label="teams" />
                    </m.div>
                  )}
                </AnimatePresence>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <Chip>TypeScript</Chip>
                  <Chip>WebSockets</Chip>
                  <Chip>Redis</Chip>
                  <Chip>Mapbox</Chip>
                </div>

                {/* evidence links — appear after save_work */}
                <AnimatePresence>
                  {step >= 5 && (
                    <m.div
                      initial={{ opacity: 0, height: 0, marginTop: 0 }}
                      animate={{ opacity: 1, height: "auto", marginTop: 8 }}
                      transition={{ duration: 0.35, ease: EASE }}
                      className="flex flex-wrap gap-1.5 overflow-hidden"
                    >
                      <span className="inline-flex items-center gap-1.5 rounded border border-border px-2 py-1 font-mono text-[10px] text-foreground-secondary">
                        <Dot /> Repo{" "}
                        <span className="text-foreground/40">
                          github.com/zb/ridematch
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded border border-border px-2 py-1 font-mono text-[10px] text-foreground-secondary">
                        <Dot /> Demo{" "}
                        <span className="text-foreground/40">
                          devpost.com/ridematch
                        </span>
                      </span>
                    </m.div>
                  )}
                </AnimatePresence>
              </div>
            </m.div>
          )}
        </AnimatePresence>

        {/* milestone */}
        <AnimatePresence>
          {step >= 7 && (
            <m.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE }}
              className="mt-4"
            >
              <div className="mb-2 font-mono text-[9px] uppercase tracking-[0.16em] text-foreground/40">
                Milestones
              </div>
              <div className="flex items-start gap-2">
                <span className="mt-1">
                  <Dot />
                </span>
                <div>
                  <div className="text-[12px] font-semibold text-foreground">
                    1st place — Mobility track
                  </div>
                  <div className="font-mono text-[10px] text-foreground-secondary">
                    HackBuffalo ’26 · May 2026
                  </div>
                </div>
              </div>
            </m.div>
          )}
        </AnimatePresence>

        {/* auto-updated footer */}
        <AnimatePresence>
          {step >= 7 && (
            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, ease: EASE }}
              className="mt-4 flex items-center gap-1.5 border-t border-border pt-3 font-mono text-[10px] text-foreground-secondary"
            >
              <Dot /> Auto-updated from your tools · just now
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export function LandingWorkDemo() {
  const reduce = useReducedMotion();
  const step = useDemoClock(!reduce);

  // Caption tracks the story beat, mirroring the film's caption band.
  const caption =
    step >= 10
      ? "Ship it to the next drop. You’re on the map."
      : step >= 1
        ? "Your copilot writes it. You don’t touch a form."
        : "Your work page builds itself from where you already work.";

  return (
    <div className="w-full">
      <div className="grid overflow-hidden rounded-xl border border-border bg-card shadow-xl shadow-black/20 sm:grid-cols-2 sm:h-[460px]">
        <div className="h-[300px] border-b border-border sm:h-auto sm:border-b-0 sm:border-r">
          <Terminal step={step} />
        </div>
        <div className="h-[420px] sm:h-auto">
          <WorkPanel step={step} />
        </div>
      </div>
      <div className="mt-4 h-5">
        <AnimatePresence mode="wait">
          <m.p
            key={caption}
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="text-center text-[13px] text-foreground-secondary"
          >
            {caption}
          </m.p>
        </AnimatePresence>
      </div>
    </div>
  );
}
