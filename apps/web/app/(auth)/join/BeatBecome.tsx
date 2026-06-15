"use client";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BECOME — the wow, one continuous surface (rebuild 2026-06-15).
//
// Fuses the old BeatWatch + BeatReveal + BeatCuration into a SINGLE surface so
// the chrome never flips. The staged-real reveal (every motion marks a REAL
// event, per DESIGN.md):
//
//   1. ASSEMBLE — the items you ALREADY parsed in DROP fade in on the LEFT
//      (they exist; this is honest replay). The RIGHT holds a deterministic
//      "reading your work…" tied to the live synthesis POST.
//   2. SETTLE   — when the POST resolves, the clustered projects settle in on
//      the right (one at a time, with a real source-span flash), and the
//      identity through-line + true-value stats settle in at the top.
//   3. CURATE   — inline, on the same cards, ONCE: keep up front / keep quiet /
//      reframe / order. No separate full-screen triage beat.
//
// Curation defaults to "all up front" — the delight is the assembly + the read;
// shaping is optional polish, never a required chore.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { m } from "framer-motion";
import { useEffect, useState } from "react";

import type {
  CurationTier,
  ProjectCuration,
  SynthesisStatus,
} from "./synthesisSession";

import {
  CatchItem,
  CatchList,
  Reveal,
  RevealStat,
  ThroughLine,
} from "@/components/motion";
import { Button, ChoiceCard } from "@/components/ui-next";
import { ArrowDown, ArrowUp, ArrowUpRight, Check } from "@/icons";
import { DURATION, EASE, enter } from "@/lib/animations";
import { cn } from "@/lib/utils";
import type {
  FramingAngle,
  RawItem,
  SynthesisFraming,
  SynthesisIdentity,
  SynthesisProject,
} from "@/types/synthesis";

const EVIDENCE_LABEL: Record<string, string> = {
  github: "repo",
  url: "live",
  pdf: "doc",
  image: "screenshot",
  text: "note",
};

const ANGLE_LABEL: Record<FramingAngle, string> = {
  build: "How you built it",
  impact: "What it did",
  growth: "What you learned",
};

function shareUrl(identity: SynthesisIdentity, name: string, handle: string) {
  const params = new URLSearchParams();
  params.set("throughLine", identity.throughLine);
  params.set("stats", JSON.stringify(identity.stats.slice(0, 3)));
  params.set("register", String(identity.register));
  if (name.trim()) {
    params.set("name", name.trim());
  }
  if (handle.trim()) {
    params.set("handle", handle.trim());
  }
  return `/api/og/synthesis?${params.toString()}`;
}

export function BeatBecome({
  status,
  projects,
  rawItems,
  identity,
  curation,
  framings,
  reducedMotion,
  name,
  handle,
  questionAnswer,
  onAnswerChange,
  onTier,
  onFraming,
  fetchFraming,
  onReorder,
  onClaim,
  onSkip,
}: {
  status: SynthesisStatus;
  projects: SynthesisProject[];
  rawItems: RawItem[];
  identity: SynthesisIdentity | null;
  curation: Record<string, ProjectCuration>;
  framings: Record<string, SynthesisFraming>;
  reducedMotion: boolean;
  name: string;
  handle: string;
  questionAnswer: string;
  onAnswerChange: (next: string) => void;
  onTier: (projectId: string, tier: CurationTier) => void;
  onFraming: (projectId: string, text: string | null) => void;
  fetchFraming: (projectId: string) => Promise<SynthesisFraming | null>;
  onReorder: (orderedIds: string[]) => void;
  /** Proceed to the claim (KEEP) step, capturing the curated plan. */
  onClaim: () => void;
  /** By-hand path: skip the show (always available) or auto-bail when the
   *  engine is down / nothing clustered. No synthesis plan is captured. */
  onSkip: () => void;
}) {
  const ready = status === "ready" && projects.length > 0;

  // How many cluster cards have "arrived". Drives the one-at-a-time settle and
  // the matching real source-span flash. Reduced motion reveals all at once
  // (derived, not lazy-initialised — projects arrive async, after mount).
  const [arrivedAnim, setArrivedAnim] = useState(0);
  const arrived = reducedMotion ? projects.length : arrivedAnim;
  const [flashing, setFlashing] = useState<Set<string>>(new Set());
  // Which card's reframe panel is open + its load state.
  const [framingFor, setFramingFor] = useState<string | null>(null);
  const [framingLoading, setFramingLoading] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  // Engine down with nothing to show → never strand the builder in an empty
  // theater; hand back to the by-hand path.
  useEffect(() => {
    if (
      (status === "unavailable" || status === "failed") &&
      projects.length === 0
    ) {
      onSkip();
    }
  }, [status, projects.length, onSkip]);

  // Choreograph arrival off the finished array, once ready.
  useEffect(() => {
    if (!ready || reducedMotion || arrived >= projects.length) {
      return;
    }
    const project = projects[arrived];
    const timer = setTimeout(
      () => {
        if (project) {
          setFlashing(new Set(project.sourceItemIds));
          setTimeout(() => setFlashing(new Set()), 220);
        }
        setArrivedAnim((n) => n + 1);
      },
      arrived === 0 ? 360 : 480,
    );
    return () => clearTimeout(timer);
  }, [ready, reducedMotion, arrived, projects]);

  const allArrived = ready && arrived >= projects.length;
  const revealed = allArrived && Boolean(identity);
  const established = (identity?.register ?? 0) >= 0.6;
  const animateReveal = revealed && !reducedMotion && !established;

  const itemsById = new Map(rawItems.map((i) => [i.id, i]));

  // Foreground order (featured = first). Built from current curation state.
  const foreground = projects
    .filter((p) => (curation[p.id]?.tier ?? "foreground") === "foreground")
    .sort(
      (a, b) => (curation[a.id]?.order ?? 0) - (curation[b.id]?.order ?? 0),
    );
  const foregroundIndex = (id: string) =>
    foreground.findIndex((p) => p.id === id);

  const moveForeground = (id: string, dir: -1 | 1) => {
    const index = foregroundIndex(id);
    const target = index + dir;
    if (index < 0 || target < 0 || target >= foreground.length) {
      return;
    }
    const next = [...foreground];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item!);
    onReorder(next.map((p) => p.id));
  };

  const openReframe = async (project: SynthesisProject) => {
    onTier(project.id, "foreground");
    setFramingFor((current) => (current === project.id ? null : project.id));
    if (!framings[project.id]) {
      setFramingLoading(true);
      await fetchFraming(project.id);
      setFramingLoading(false);
    }
  };

  // ── The honesty valve: thin synthesis → ask, never invent. ─────────────
  const needsQuestion = revealed && identity?.needsQuestion;

  // Identity zone copy while assembling.
  const assemblingHeadline = !ready
    ? "Pulling it together"
    : allArrived
      ? projects.length === 1
        ? "Found your project"
        : `Found ${projects.length} projects`
      : "Grouping what goes together";

  const stats = identity?.stats.slice(0, 3) ?? [];
  const STAT_STEP = 0.12;

  return (
    <div className="flex flex-col gap-10">
      {/* ── IDENTITY ZONE — morphs from "reading" to the through-line ──── */}
      <div className="flex flex-col gap-5">
        {needsQuestion ? (
          // One sharp question instead of a fabricated persona.
          <div className="flex flex-col gap-5">
            <p className="eyebrow">One quick thing</p>
            <h2 className="text-[clamp(1.6rem,4vw,2.25rem)] font-semibold leading-[1.12] tracking-tight text-foreground">
              {identity?.question ??
                "What's the one thing you most want this record to show?"}
            </h2>
            <textarea
              value={questionAnswer}
              onChange={(e) => onAnswerChange(e.target.value)}
              rows={2}
              placeholder="One sentence is plenty…"
              aria-label="Your answer"
              autoFocus={!reducedMotion}
              className="w-full resize-none rounded-input border border-border bg-background px-3.5 py-3 text-[15px] text-foreground outline-hidden transition-colors placeholder:text-foreground-secondary/55 focus:border-success focus:ring-2 focus:ring-success/35 focus:ring-offset-2 focus:ring-offset-background"
            />
          </div>
        ) : revealed && identity ? (
          // THE REVEAL — stats settle first, then the through-line lands last
          // with its one blue underline. `order` keeps the line visually on top
          // while it resolves LAST in the stagger (per the reveal doctrine).
          <Reveal
            className="flex flex-col gap-5"
            stagger={animateReveal ? STAT_STEP : 0}
          >
            <p className="eyebrow order-first">Your through-line</p>
            {stats.length > 0 && (
              <div className="order-3 flex flex-wrap items-stretch divide-x divide-border">
                {stats.map((stat, index) => (
                  <RevealStat
                    key={`${stat.label}-${index}`}
                    className="flex flex-col gap-1 px-6 first:pl-0"
                    value={stat.value}
                    label={stat.label}
                    valueClassName="font-sans text-[2rem] font-semibold leading-none tracking-tight tabular-nums"
                    labelClassName="mt-0 text-[12.5px] text-foreground-secondary"
                  />
                ))}
              </div>
            )}
            <ThroughLine
              className={cn(
                "order-2 font-semibold tracking-tight text-foreground",
                established
                  ? "text-[clamp(1.9rem,4vw,2.4rem)] leading-tight"
                  : "text-[clamp(2rem,5.5vw,3.25rem)] leading-[1.06]",
              )}
            >
              {identity.throughLine}
            </ThroughLine>
          </Reveal>
        ) : (
          // ASSEMBLING — calm, honest, no fake spinner in the headline.
          <div className="flex flex-col gap-2">
            <p className="eyebrow">Reading your work</p>
            <h2 className="text-[26px] font-semibold leading-tight tracking-tight text-foreground">
              {assemblingHeadline}
            </h2>
          </div>
        )}
      </div>

      {/* ── THE SPLIT — your real items (left), the record (right) ──────── */}
      <div className="grid gap-8 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-12">
        {/* LEFT — what you gave it (real; the only Mono in the flow). */}
        <div className="flex flex-col gap-2">
          <p className="mb-1 text-[11px] uppercase tracking-[0.14em] text-foreground-tertiary">
            What you gave it
          </p>
          <ul className="flex flex-col gap-1.5">
            {rawItems.map((item, index) => {
              const isFlashing = flashing.has(item.id);
              return (
                <m.li
                  key={item.id}
                  initial={reducedMotion ? false : { opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    duration: DURATION.enter,
                    delay: reducedMotion ? 0 : index * 0.06,
                    ease: EASE.out,
                  }}
                  className={cn(
                    "truncate rounded-input border px-2.5 py-1.5 font-mono text-[12px] transition-colors duration-200",
                    isFlashing
                      ? "border-success bg-success/10 text-foreground"
                      : "border-transparent text-foreground-tertiary",
                  )}
                >
                  {item.sourceUrl ?? item.title}
                </m.li>
              );
            })}
          </ul>
        </div>

        {/* RIGHT — the record. Cards settle in; gain inline curation once ready. */}
        <div className="flex min-h-[180px] flex-col gap-3">
          {!ready && (
            <p className="text-[14px] text-foreground-secondary">
              {status === "unavailable" || status === "failed"
                ? "Couldn't auto-group this one — you'll shape it by hand next."
                : "Reading what you shipped…"}
            </p>
          )}
          <CatchList className="flex flex-col gap-3">
            {projects.slice(0, arrived).map((project) => {
              const c = curation[project.id];
              const tier = c?.tier ?? "foreground";
              const isForeground = tier === "foreground";
              const fgIndex = foregroundIndex(project.id);
              const isFeatured = isForeground && fgIndex === 0;
              const sources = project.sourceItemIds
                .map((id) => itemsById.get(id))
                .filter((i): i is RawItem => Boolean(i));
              const description = c?.chosenFraming ?? project.description;

              return (
                <CatchItem
                  key={project.id}
                  className={cn(
                    "rounded-card border p-4 transition-colors",
                    isForeground
                      ? "border-border bg-card/40"
                      : "border-border/60 bg-transparent opacity-65",
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[15px] font-semibold tracking-tight text-foreground">
                      {project.title}
                    </p>
                    {isFeatured && revealed && (
                      <span className="flex shrink-0 items-center gap-1 text-[11px] font-medium text-success">
                        <Check className="size-3" strokeWidth={2.5} /> Headlines
                      </span>
                    )}
                  </div>
                  {description && (
                    <p className="mt-1.5 text-[13px] leading-relaxed text-foreground-secondary">
                      {description}
                    </p>
                  )}
                  {sources.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {sources.map((item) => (
                        <a
                          key={item.id}
                          href={item.sourceUrl ?? undefined}
                          target={item.sourceUrl ? "_blank" : undefined}
                          rel="noreferrer"
                          className={cn(
                            "rounded-badge border border-border px-1.5 py-0.5 text-[10.5px] font-medium text-foreground-tertiary",
                            item.sourceUrl &&
                              "transition-colors hover:border-success hover:text-foreground",
                          )}
                        >
                          {EVIDENCE_LABEL[item.type] ?? "source"}
                        </a>
                      ))}
                    </div>
                  )}

                  {/* Inline curation — only once the read has fully landed. */}
                  {revealed && (
                    <>
                      {framingFor === project.id && (
                        <div className="mt-4 flex flex-col gap-2">
                          <p className="text-[12px] font-medium text-foreground-secondary">
                            Pick the angle that&apos;s you:
                          </p>
                          {framingLoading && (
                            <p className="text-[13px] text-foreground-tertiary">
                              Writing a few ways to say it…
                            </p>
                          )}
                          {(framings[project.id]?.framings ?? []).map((f) => {
                            const selected = c?.chosenFraming === f.text;
                            return (
                              <ChoiceCard
                                key={f.angle}
                                selected={selected}
                                title={ANGLE_LABEL[f.angle]}
                                description={f.text}
                                onClick={() =>
                                  onFraming(
                                    project.id,
                                    selected ? null : f.text,
                                  )
                                }
                              />
                            );
                          })}
                          {!framingLoading &&
                            (framings[project.id]?.framings ?? []).length ===
                              0 && (
                              <p className="text-[13px] text-foreground-tertiary">
                                Couldn&apos;t draft framings — the description
                                above works fine.
                              </p>
                            )}
                        </div>
                      )}

                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                        <Button
                          type="button"
                          variant={isForeground ? "secondary" : "primary"}
                          size="sm"
                          onClick={() =>
                            onTier(
                              project.id,
                              isForeground ? "quiet" : "foreground",
                            )
                          }
                        >
                          {isForeground ? "Keep quiet" : "Push forward"}
                        </Button>
                        {isForeground && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => void openReframe(project)}
                          >
                            Reframe
                          </Button>
                        )}
                        {isForeground && foreground.length > 1 && (
                          <span className="ml-auto flex items-center gap-0.5">
                            <button
                              type="button"
                              aria-label={`Move ${project.title} up`}
                              disabled={fgIndex === 0}
                              onClick={() => moveForeground(project.id, -1)}
                              className="rounded-button p-1 text-foreground-tertiary transition-colors hover:text-foreground disabled:opacity-30 focus-blue"
                            >
                              <ArrowUp className="size-3.5" strokeWidth={1.8} />
                            </button>
                            <button
                              type="button"
                              aria-label={`Move ${project.title} down`}
                              disabled={fgIndex === foreground.length - 1}
                              onClick={() => moveForeground(project.id, 1)}
                              className="rounded-button p-1 text-foreground-tertiary transition-colors hover:text-foreground disabled:opacity-30 focus-blue"
                            >
                              <ArrowDown
                                className="size-3.5"
                                strokeWidth={1.8}
                              />
                            </button>
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </CatchItem>
              );
            })}
          </CatchList>
        </div>
      </div>

      {/* ── Share + Claim ──────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="primary"
          size="lg"
          disabled={
            !ready ||
            (revealed && needsQuestion && !questionAnswer.trim()) ||
            foreground.length === 0
          }
          onClick={onClaim}
        >
          {!ready
            ? "Reading…"
            : foreground.length === 0
              ? "Push at least one forward"
              : "Claim your record"}
        </Button>
        {revealed && identity && !needsQuestion && (
          <Button
            type="button"
            variant="secondary"
            size="lg"
            rightIcon={<ArrowUpRight className="size-4" strokeWidth={1.8} />}
            onClick={() => setShareOpen((v) => !v)}
          >
            Share this
          </Button>
        )}
        {/* The "too cool for the show" guard — never a trap. */}
        {!revealed && (
          <button
            type="button"
            onClick={onSkip}
            className="text-[13px] text-foreground-tertiary transition-colors hover:text-foreground-secondary focus-blue"
          >
            Set this up by hand &rarr;
          </button>
        )}
      </div>

      {revealed && identity && shareOpen && !needsQuestion && (
        <m.div
          variants={enter.resolve(reducedMotion)}
          initial="initial"
          animate="animate"
          className="flex flex-col gap-3 rounded-card border border-border bg-card/40 p-4"
        >
          <p className="text-[13px] text-foreground-secondary">
            A card you can post — built from what you actually shipped.
          </p>
          <img
            src={shareUrl(identity, name, handle)}
            alt="Your share card"
            className="w-full max-w-[20rem] rounded-card border border-border"
            width={1080}
            height={1350}
          />
          <a
            href={shareUrl(identity, name, handle)}
            target="_blank"
            rel="noreferrer"
            className="text-[13px] font-medium text-success hover:underline"
          >
            Open the full image &rarr;
          </a>
        </m.div>
      )}
    </div>
  );
}
