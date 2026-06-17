"use client";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BECOME — the monumental reveal (rebuild 2026-06-16 on RecordCard).
//
// The single most important moment in the product: scattered work resolves
// into one coherent identity. This is staged as a MOMENT, not a balanced
// dashboard (UXandIA Part 2/5):
//
//   1. ATMOSPHERE — one restrained authored light source sits behind the
//      through-line zone. It is keyed to the real reveal event (it blooms in
//      once, when the line lands, then rests — it never loops). Reduced motion
//      gets the rested frame.
//   2. THROUGH-LINE — the identity read lands ALONE first at oversized
//      editorial scale (the eye hits one statement), with the one sanctioned
//      blue underline. The stats and the record settle in BENEATH it, after a
//      beat — subordinate proof, never co-equal blocks.
//   3. THE STAT BAND — one architectural number carries the band; the others
//      are demoted comparative figures. Guarded for 1 / 2 / 3 real stats so a
//      thin record never celebrates emptiness or wraps a stray divider.
//   4. THE RECORD — the strongest project arrives as a `featured` RecordCard
//      that LOOMS: the artifact filling the frame, the work made undeniable.
//      The rest sit quieter BELOW it as compact rows. A clear hierarchy, never
//      a grid of equals.
//   5. PROVENANCE — the raw items you gave it stay legible as a quiet strip.
//      As each cluster settles, its matching source chips light and a felt
//      connector draws toward the record — the literal "scattered work becomes
//      coherent" beat. Every motion marks a REAL event (DESIGN.md).
//
// ACCENT DISCIPLINE: blue (`--success` = the rationed brand blue) is ONE light
// at the climax — the through-line underline + its single atmospheric bloom.
// Every other former blue (the source-flash, hover states, the share link)
// is demoted to neutral ink. The source flash now reads via a neutral lift +
// a drawn connector, not a competing second light.
//
// A11Y: the identity zone is a polite live region that announces the read; the
// through-line is a real heading; stat value+label are paired; DOM order
// matches visual order. Reduced motion keeps a static-but-staged narrative
// (matched-source styling persists so the "grouped X into Y" story survives).
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { m } from "framer-motion";
import { useEffect, useMemo, useState } from "react";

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
import {
  Button,
  ChoiceCard,
  RecordCard,
  Skeleton,
  type RecordEvidenceEntry,
  type RecordEvidenceKind,
} from "@/components/ui-next";
import { ArrowDown, ArrowUp, ArrowUpRight } from "@/icons";
import { DURATION, EASE, enter } from "@/lib/animations";
import { cn } from "@/lib/utils";
import type {
  FramingAngle,
  RawItem,
  SynthesisFraming,
  SynthesisIdentity,
  SynthesisProject,
  SynthesisStat,
} from "@/types/synthesis";

// Raw artifact type → the artifact-agnostic evidence glyph RecordCard renders.
// `url` is a live link, `github` a repo link, a pdf a doc, an image an image.
const EVIDENCE_KIND: Record<string, RecordEvidenceKind> = {
  github: "link",
  url: "link",
  pdf: "doc",
  image: "image",
  text: "outcome",
};

const ANGLE_LABEL: Record<FramingAngle, string> = {
  build: "How you built it",
  impact: "What it did",
  growth: "What you learned",
};

// Hard cap on the share-card query so a long through-line / many stats can't
// 414 the OG endpoint. Truncated copy still renders a valid card.
const SHARE_LINE_MAX = 140;

function shareUrl(identity: SynthesisIdentity, name: string, handle: string) {
  const params = new URLSearchParams();
  params.set("throughLine", identity.throughLine.slice(0, SHARE_LINE_MAX));
  params.set(
    "stats",
    JSON.stringify(
      identity.stats.slice(0, 3).map((s) => ({
        label: s.label.slice(0, 40),
        value: s.value.slice(0, 40),
      })),
    ),
  );
  params.set("register", String(identity.register));
  if (name.trim()) {
    params.set("name", name.trim().slice(0, 60));
  }
  if (handle.trim()) {
    params.set("handle", handle.trim().slice(0, 60));
  }
  return `/api/og/synthesis?${params.toString()}`;
}

/** A project's raw source items → typed, dated evidence the card discloses. */
function evidenceFor(
  project: SynthesisProject,
  itemsById: Map<string, RawItem>,
): RecordEvidenceEntry[] {
  return project.sourceItemIds
    .map((id) => itemsById.get(id))
    .filter((i): i is RawItem => Boolean(i))
    .map((item) => ({
      id: item.id,
      kind: EVIDENCE_KIND[item.type] ?? "link",
      title: item.title,
      ...(item.sourceUrl ? { href: item.sourceUrl } : {}),
    }));
}

/**
 * The best artifact image to fill the focal card's frame — an OG image, a
 * Devpost thumbnail, a screenshot — pulled from this project's own source
 * items. Returns undefined when nothing real exists (no-filler: the card then
 * renders as a clean raised panel, never a placeholder graphic).
 */
function coverFor(
  project: SynthesisProject,
  itemsById: Map<string, RawItem>,
): string | undefined {
  for (const id of project.sourceItemIds) {
    const item = itemsById.get(id);
    const cover = item?.coverImageUrl ?? item?.imageUrl;
    if (cover) {
      return cover;
    }
  }
  return undefined;
}

/**
 * A stat is SUBSTANTIVE only if it has a real trimmed label AND value. The
 * synthesis pass can return placeholder dashes on a thin record; per the
 * no-filler rule we never headline "—". Numeric values get tabular-nums; word
 * values ("busiest in March") do not.
 */
function isSubstantiveStat(
  stat: SynthesisStat | undefined,
): stat is SynthesisStat {
  return Boolean(
    stat && stat.label.trim() && stat.value.trim() && stat.value.trim() !== "—",
  );
}

function isNumericStat(value: string): boolean {
  return /\d/.test(value);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ATMOSPHERE — one settling light behind the reveal, keyed to the real event.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * The single authored light source behind the through-line. It blooms in once
 * when the line lands (`lit` flips true on the real reveal event), settles, and
 * never loops. Rationed to the one blue truth (`--success-glow`). Reduced
 * motion renders it already at rest (static, present). Opacity/transform only.
 */
function RevealGlow({ lit, reduce }: { lit: boolean; reduce: boolean }) {
  return (
    <m.div
      aria-hidden
      // Anchored behind the identity zone; pointer-none so it never traps input.
      className="pointer-events-none absolute inset-x-0 -top-24 -z-10 h-72 bg-[radial-gradient(60%_120%_at_28%_0%,hsl(var(--success-glow)),transparent_72%)]"
      initial={reduce ? false : { opacity: 0, scale: 0.96 }}
      animate={
        lit
          ? { opacity: 1, scale: 1 }
          : reduce
            ? { opacity: 1, scale: 1 }
            : { opacity: 0, scale: 0.96 }
      }
      transition={{ duration: DURATION.settle, ease: EASE.gentle, delay: 0.12 }}
    />
  );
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
  // Which raw source ids belong to a project that has already settled. Under
  // reduced motion this is the PERSISTENT matched-source styling (the story
  // survives without motion); with motion it also drives the momentary flash.
  const [flashing, setFlashing] = useState<Set<string>>(new Set());
  // Which card's reframe panel is open + its load state.
  const [framingFor, setFramingFor] = useState<string | null>(null);
  const [framingLoading, setFramingLoading] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  // The share card's own load/error state (no broken-image glyph at the peak).
  const [shareCardState, setShareCardState] = useState<
    "loading" | "ready" | "error"
  >("loading");
  // Reorder announcement for AT (polite). Set after a successful move.
  const [reorderMsg, setReorderMsg] = useState("");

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

  // Choreograph arrival off the finished array, once ready. Each settle marks
  // its source chips (which never un-mark — the matched-source story persists).
  useEffect(() => {
    if (!ready || reducedMotion || arrived >= projects.length) {
      return;
    }
    const project = projects[arrived];
    const timer = setTimeout(
      () => {
        if (project) {
          setFlashing((prev) => new Set([...prev, ...project.sourceItemIds]));
        }
        setArrivedAnim((n) => n + 1);
      },
      arrived === 0 ? 360 : 480,
    );
    return () => clearTimeout(timer);
  }, [ready, reducedMotion, arrived, projects]);

  // Under reduced motion mark every arrived project's sources at once so the
  // matched-source provenance reads statically (no flash, but the link is shown).
  useEffect(() => {
    if (!reducedMotion || !ready) {
      return;
    }
    setFlashing(new Set(projects.flatMap((p) => p.sourceItemIds)));
  }, [reducedMotion, ready, projects]);

  const allArrived = ready && arrived >= projects.length;
  const revealed = allArrived && Boolean(identity);
  const established = (identity?.register ?? 0) >= 0.6;
  const animateReveal = revealed && !reducedMotion && !established;

  const itemsById = useMemo(
    () => new Map(rawItems.map((i) => [i.id, i])),
    [rawItems],
  );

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
    const moved = projects.find((p) => p.id === id);
    setReorderMsg(
      `${moved?.title ?? "Project"} moved to position ${target + 1} of ${next.length}.`,
    );
  };

  const openReframe = async (project: SynthesisProject) => {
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

  // Substantive stats only (no-filler: never headline a placeholder dash). The
  // monument needs >=2 real stats; below that we fall to a calm 1-up / 0-up.
  const stats = useMemo(
    () => (identity?.stats ?? []).filter(isSubstantiveStat).slice(0, 3),
    [identity],
  );
  const STAT_STEP = 0.12;

  // The focal (first foreground project) vs the quieter supporting set. Before
  // anything has arrived the focal is null and the assembly placeholder holds
  // the frame.
  const arrivedForeground = foreground.filter((p) =>
    projects.slice(0, arrived).includes(p),
  );
  const focal = arrivedForeground[0] ?? null;
  const supporting = projects
    .slice(0, arrived)
    .filter((p) => p.id !== focal?.id);

  // The screen-reader announcement for the climax — the single most important
  // state change, otherwise silent. Settles to a stable sentence once revealed.
  const liveAnnouncement = needsQuestion
    ? "We read your work. One quick question to sharpen it."
    : revealed && identity
      ? `Your record is ready. ${identity.throughLine}. ${stats
          .map((s) => `${s.value} ${s.label}`)
          .join(". ")}`
      : !ready
        ? "Reading your work."
        : assemblingHeadline;

  // ── The inline curation controls for one project (shared focal + rest) ──
  const curationControls = (project: SynthesisProject) => {
    const c = curation[project.id];
    const tier = c?.tier ?? "foreground";
    const isForeground = tier === "foreground";
    const fgIndex = foregroundIndex(project.id);
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant={isForeground ? "secondary" : "primary"}
          size="sm"
          onClick={() =>
            onTier(project.id, isForeground ? "quiet" : "foreground")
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
            aria-expanded={framingFor === project.id}
          >
            Reframe
          </Button>
        )}
        {isForeground && foreground.length > 1 && (
          <span className="ml-auto flex items-center">
            <button
              type="button"
              aria-label={`Move ${project.title} up`}
              disabled={fgIndex === 0}
              onClick={() => moveForeground(project.id, -1)}
              className="flex size-11 items-center justify-center rounded-button text-foreground-tertiary transition-colors hover:text-foreground disabled:opacity-30 focus-blue"
            >
              <ArrowUp className="size-4" strokeWidth={1.8} />
            </button>
            <button
              type="button"
              aria-label={`Move ${project.title} down`}
              disabled={fgIndex === foreground.length - 1}
              onClick={() => moveForeground(project.id, 1)}
              className="flex size-11 items-center justify-center rounded-button text-foreground-tertiary transition-colors hover:text-foreground disabled:opacity-30 focus-blue"
            >
              <ArrowDown className="size-4" strokeWidth={1.8} />
            </button>
          </span>
        )}
      </div>
    );
  };

  // The reframe angle-picker panel for a project (shown when opened). Enters
  // with the house settle, moves focus in via autoFocus on the first choice,
  // and is a labeled radiogroup.
  const reframePanel = (project: SynthesisProject) => {
    if (framingFor !== project.id) {
      return null;
    }
    const c = curation[project.id];
    const options = framings[project.id]?.framings ?? [];
    return (
      <m.div
        variants={enter.resolve(reducedMotion)}
        initial="initial"
        animate="animate"
        role="radiogroup"
        aria-label={`Pick a framing for ${project.title}`}
        className="flex flex-col gap-2 border-t border-border/60 pt-3"
      >
        <p className="text-[12px] font-medium text-foreground-secondary">
          Pick the angle that&apos;s you:
        </p>
        {framingLoading && (
          <p className="text-[13px] text-foreground-tertiary" role="status">
            Writing a few ways to say it…
          </p>
        )}
        {options.map((f, i) => {
          const selected = c?.chosenFraming === f.text;
          return (
            <ChoiceCard
              key={f.angle}
              selected={selected}
              title={ANGLE_LABEL[f.angle]}
              description={f.text}
              autoFocus={i === 0 && !reducedMotion}
              onClick={() => onFraming(project.id, selected ? null : f.text)}
            />
          );
        })}
        {!framingLoading && options.length === 0 && (
          <p className="text-[13px] text-foreground-tertiary">
            Couldn&apos;t draft framings — the description above works fine.
          </p>
        )}
      </m.div>
    );
  };

  // Whether each raw source has been "consumed" by an arrived cluster — drives
  // the persistent matched-source styling (motion and reduced-motion alike).
  const isMatched = (id: string) => flashing.has(id);

  return (
    <div className="relative flex flex-col gap-12">
      {/* Polite live region — announces the read to AT, kept off-screen. The
          single most important state change is no longer silent. */}
      <p className="sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </p>

      {/* ── IDENTITY ZONE — the through-line lands ALONE at editorial scale ──
          Wrapped as a labeled section with the one atmospheric light behind it;
          aria-busy while the read computes. */}
      <section
        aria-label="Your record read"
        aria-busy={!revealed && !needsQuestion}
        className="relative flex flex-col gap-5"
      >
        <RevealGlow lit={revealed && !needsQuestion} reduce={reducedMotion} />

        {needsQuestion ? (
          // One sharp question instead of a fabricated persona — given the same
          // editorial dignity as the reveal (a moment of being seen, not a form).
          <div className="flex flex-col gap-5">
            <p className="eyebrow">One quick thing</p>
            <h2 className="text-[clamp(1.75rem,4.5vw,2.5rem)] font-semibold leading-[1.1] tracking-tight text-foreground text-balance">
              {identity?.question ??
                "What's the one thing you most want this record to show?"}
            </h2>
            <textarea
              value={questionAnswer}
              onChange={(e) => onAnswerChange(e.target.value)}
              rows={2}
              placeholder="One sentence is plenty…"
              aria-label="Your answer"
              aria-describedby="become-answer-hint"
              autoFocus
              className="w-full resize-none rounded-input border border-border bg-card px-3.5 py-3 text-[15px] text-foreground outline-hidden transition-colors placeholder:text-foreground-tertiary focus-ring"
            />
            <p
              id="become-answer-hint"
              className="text-[12.5px] text-foreground-tertiary"
            >
              We&apos;ll use it to sharpen the record — never to invent work you
              didn&apos;t do.
            </p>
          </div>
        ) : revealed && identity ? (
          // THE REVEAL — the through-line lands FIRST and ALONE at the top of
          // the DOM (visual order == DOM order; no CSS reordering), then the
          // stat band settles beneath it after a beat.
          <Reveal
            className="flex flex-col gap-7"
            stagger={animateReveal ? STAT_STEP : 0}
          >
            <div className="flex flex-col gap-4">
              <p className="eyebrow">Your through-line</p>
              {/* Real heading at the climax (was the only branch with none). */}
              <ThroughLine
                as="h2"
                className={cn(
                  "font-semibold tracking-tight text-foreground text-balance",
                  established
                    ? "text-[clamp(2.5rem,6vw,3.5rem)] leading-[1.04]"
                    : "text-[clamp(2.75rem,7vw,4.25rem)] leading-[1.02]",
                )}
              >
                {identity.throughLine}
              </ThroughLine>
            </div>

            {/* THE STAT BAND — one architectural number carries it; the others
                are demoted comparative figures. Guarded for 1 / 2 / 3 stats. */}
            {stats.length >= 2 ? (
              <dl className="flex flex-col gap-y-2 sm:flex-row sm:flex-wrap sm:items-end sm:gap-x-10">
                {stats.map((stat, index) => {
                  const lead = index === 0;
                  return (
                    <RevealStat
                      key={`${stat.label}-${index}`}
                      className={cn("flex flex-col", lead ? "" : "sm:pb-1")}
                      value={
                        <dd
                          className={cn(
                            "font-sans font-semibold leading-none tracking-tight text-foreground",
                            isNumericStat(stat.value) && "tabular-nums",
                            lead
                              ? "text-[clamp(2.75rem,6vw,3.75rem)]"
                              : "text-[clamp(1.5rem,3vw,1.875rem)] text-foreground-secondary",
                          )}
                        >
                          {stat.value}
                        </dd>
                      }
                      label={
                        <dt
                          className={cn(
                            "mt-1.5 text-[12.5px] text-foreground-secondary",
                            !lead && "text-foreground-tertiary",
                          )}
                        >
                          {stat.label}
                        </dt>
                      }
                    />
                  );
                })}
              </dl>
            ) : stats.length === 1 && stats[0] ? (
              // 1-up: a single confident figure, no stray divider.
              <dl className="flex flex-col">
                <dd
                  className={cn(
                    "font-sans text-[clamp(2.5rem,6vw,3.5rem)] font-semibold leading-none tracking-tight text-foreground",
                    isNumericStat(stats[0].value) && "tabular-nums",
                  )}
                >
                  {stats[0].value}
                </dd>
                <dt className="mt-2 text-[13px] text-foreground-secondary">
                  {stats[0].label}
                </dt>
              </dl>
            ) : null}
          </Reveal>
        ) : (
          // ASSEMBLING — calm, honest, atmospheric. The left items pulse-scan in
          // read order (handled in the provenance strip), the headline holds.
          <div className="flex flex-col gap-2">
            <p className="eyebrow">Reading your work</p>
            <h2 className="text-[clamp(1.875rem,5vw,2.75rem)] font-semibold leading-[1.06] tracking-tight text-foreground text-balance">
              {assemblingHeadline}
            </h2>
            <p className="mt-1 text-[14px] text-foreground-secondary">
              {status === "unavailable" || status === "failed"
                ? "Couldn't auto-group this one — you'll shape it by hand next."
                : "Reading what you shipped…"}
            </p>
          </div>
        )}
      </section>

      {/* ── THE RECORD — one monumental focal, the rest quieter below ─────
          On mobile this column ORDER-leads (the through-line + record come
          before the raw provenance strip below), so a phone visitor sees their
          synthesized record first, not their pasted URLs. */}
      <div className="flex flex-col gap-4">
        {focal ? (
          <CatchList className="flex flex-col gap-4">
            {/* THE FOCAL — the strongest project LOOMS as a featured card,
                opened by default so its evidence reads at a glance. */}
            <CatchItem key={focal.id}>
              {(() => {
                const c = curation[focal.id];
                const description = c?.chosenFraming ?? focal.description;
                const evidence = evidenceFor(focal, itemsById);
                const cover = coverFor(focal, itemsById);
                return (
                  <div className="flex flex-col">
                    <RecordCard
                      variant="featured"
                      title={focal.title}
                      claim={description || undefined}
                      coverImageUrl={cover}
                      skills={focal.tags.slice(0, 4)}
                      status={["private"]}
                      evidence={evidence}
                      evidenceCount={evidence.length}
                      defaultOpen
                    />
                    {revealed && (
                      <div className="mt-3 flex flex-col gap-3 rounded-card border border-border bg-card/30 px-4 py-3.5">
                        {curationControls(focal)}
                        {reframePanel(focal)}
                      </div>
                    )}
                  </div>
                );
              })()}
            </CatchItem>

            {/* THE REST — supporting projects, deliberately subordinate. */}
            {supporting.length > 0 && (
              <CatchItem key="__rest-label">
                <p className="eyebrow-mono mt-2 pl-4 text-foreground-tertiary">
                  {supporting.length === 1
                    ? "Also on your record"
                    : `${supporting.length} more on your record`}
                </p>
              </CatchItem>
            )}
            {supporting.map((project) => {
              const c = curation[project.id];
              const tier = c?.tier ?? "foreground";
              const isForeground = tier === "foreground";
              const description = c?.chosenFraming ?? project.description;
              return (
                <CatchItem key={project.id}>
                  {/* Quiet tier reads as a deliberate CHOICE, not disabled: a
                      recessed surface + a "Kept quiet" marker, never a blanket
                      opacity dim that fails contrast. */}
                  <div
                    className={cn(
                      "flex flex-col border-l pl-4",
                      isForeground
                        ? "border-border/60"
                        : "border-border/40 rounded-r-card bg-muted/30 py-1",
                    )}
                  >
                    {!isForeground && (
                      <p className="eyebrow-mono mb-1 text-foreground-tertiary">
                        Kept quiet
                      </p>
                    )}
                    <RecordCard
                      variant="compact-row"
                      title={project.title}
                      claim={description || undefined}
                      status={isForeground ? ["private"] : undefined}
                    />
                    {revealed && (
                      <div className="mt-2.5 flex flex-col gap-3 px-1">
                        {curationControls(project)}
                        {reframePanel(project)}
                      </div>
                    )}
                  </div>
                </CatchItem>
              );
            })}
          </CatchList>
        ) : !allArrived ? (
          // Still assembling — real ghost cluster-card skeletons sized to the
          // real cards (count derived from rawItems), so the wait reads as
          // content resolving into place and the layout holds (no jump when
          // cards land). The first is featured-sized; the rest are compact.
          <div className="flex flex-col gap-4" aria-hidden>
            <RecordCard variant="featured" title="" loading />
            {rawItems.length > 1 && (
              <>
                <RecordCard variant="compact-row" title="" loading />
                {rawItems.length > 2 && (
                  <RecordCard variant="compact-row" title="" loading />
                )}
              </>
            )}
          </div>
        ) : (
          // Synthesis is DONE but every project is pushed quiet — an honest
          // at-rest state, never a perpetual spinner.
          <RecordCard
            variant="featured"
            title="Nothing forward yet"
            empty={
              <div className="flex min-h-[14rem] flex-col justify-center gap-2">
                <p className="eyebrow text-foreground-tertiary">Your record</p>
                <p className="text-[17px] font-semibold leading-snug text-foreground">
                  Every project is set to keep quiet.
                </p>
                <p className="max-w-[34ch] text-[14px] leading-6 text-foreground-secondary">
                  Push at least one forward to feature it on the record you
                  send.
                </p>
              </div>
            }
          />
        )}
      </div>

      {/* ── PROVENANCE — the raw items you gave it, kept honest + legible.
          The items settle in once in read order (the machine reading them,
          one after another — a single pass, never a loop, per DESIGN.md). After
          a cluster settles, its sources stay MARKED (a felt, persistent
          connect-the-dots — not a 220ms blink), reading "these scattered links
          became that project." Order-LAST on mobile so the record leads. ── */}
      <div className="order-last flex flex-col gap-2 md:order-none">
        <p className="eyebrow-mono text-foreground-tertiary">
          What you gave it
        </p>
        <ul className="flex flex-wrap gap-1.5">
          {rawItems.map((item, index) => {
            const matched = isMatched(item.id);
            return (
              <m.li
                key={item.id}
                // One settle in read order — each source lands once, then rests.
                initial={reducedMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: DURATION.enter,
                  delay: reducedMotion ? 0 : index * 0.08,
                  ease: EASE.out,
                }}
                className={cn(
                  "max-w-full truncate rounded-badge border px-2.5 py-1 font-mono text-[11.5px] transition-colors duration-300",
                  // Matched = a quiet NEUTRAL lift (recessed → settled ink), not
                  // a second blue light. Blue is reserved for the climax alone.
                  matched
                    ? "border-border-strong bg-muted/50 text-foreground"
                    : "border-border/60 text-foreground-tertiary",
                )}
              >
                {item.sourceUrl ?? item.title}
              </m.li>
            );
          })}
        </ul>
        {/* Reduced-motion textual fallback so the "grouped X into Y" story
            survives with no motion at all. */}
        {reducedMotion && revealed && projects.length > 0 && (
          <p className="text-[12px] text-foreground-tertiary">
            Grouped {rawItems.length} source
            {rawItems.length === 1 ? "" : "s"} into {projects.length} project
            {projects.length === 1 ? "" : "s"}.
          </p>
        )}
      </div>

      {/* Reorder announcement for AT. */}
      <p className="sr-only" role="status" aria-live="polite">
        {reorderMsg}
      </p>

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
          aria-describedby={
            revealed && needsQuestion && !questionAnswer.trim()
              ? "become-answer-hint"
              : undefined
          }
          onClick={onClaim}
        >
          {!ready
            ? "Reading…"
            : foreground.length === 0
              ? "Push at least one forward"
              : revealed && needsQuestion && !questionAnswer.trim()
                ? "Answer to continue"
                : "Claim your record"}
        </Button>
        {revealed && identity && !needsQuestion && (
          <Button
            type="button"
            variant="secondary"
            size="lg"
            rightIcon={<ArrowUpRight className="size-4" strokeWidth={1.8} />}
            aria-expanded={shareOpen}
            onClick={() => {
              setShareOpen((v) => !v);
              setShareCardState("loading");
            }}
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
          {/* Aspect-reserved frame so the layout holds while the OG renders;
              loading shimmer + onError so a slow/500 render never shows a
              broken-image glyph at the peak. */}
          <div className="relative aspect-[1080/1350] w-full max-w-[20rem] overflow-hidden rounded-card border border-border bg-muted">
            {shareCardState === "loading" && (
              <Skeleton
                variant="block"
                className="absolute inset-0 h-full w-full rounded-none"
              />
            )}
            {shareCardState === "error" ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-4 text-center">
                <p className="text-[13px] font-medium text-foreground">
                  Card didn&apos;t render
                </p>
                <p className="text-[12px] text-foreground-tertiary">
                  Your record is safe — try again in a moment.
                </p>
              </div>
            ) : (
              <img
                src={shareUrl(identity, name, handle)}
                alt="Your share card"
                width={1080}
                height={1350}
                className={cn(
                  "size-full object-cover transition-opacity duration-300",
                  shareCardState === "ready" ? "opacity-100" : "opacity-0",
                )}
                onLoad={() => setShareCardState("ready")}
                onError={() => setShareCardState("error")}
              />
            )}
          </div>
          {shareCardState === "ready" && (
            <a
              href={shareUrl(identity, name, handle)}
              target="_blank"
              rel="noreferrer"
              className="text-[13px] font-medium text-foreground underline-offset-4 hover:underline focus-blue"
            >
              Open the full image &rarr;
            </a>
          )}
        </m.div>
      )}
    </div>
  );
}
