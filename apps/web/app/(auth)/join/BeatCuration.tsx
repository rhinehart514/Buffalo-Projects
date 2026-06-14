"use client";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Beat 5 — curation. A triage DECK (not a swipe game): one active card on
// surface.elevated, explicit "push forward" / "keep quiet" Buttons, static
// position dots (NEVER a meter). On a reframe, fetch 2–3 framings → ChoiceCards
// (build / impact / growth); tap the one that's you (no empty text box).
//
// Pushed-forward cards layout-animate into a foreground tray and can be
// reordered (Up/Down — keyboard-safe, no drag-only trap). The foreground/quiet
// split + chosen framing = the record's structure the orchestrator saves.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { AnimatePresence, m } from "framer-motion";
import { useState } from "react";

import type { CurationTier, ProjectCuration } from "./synthesisSession";

import { Button, ChoiceCard } from "@/components/ui-next";
import { ArrowDown, ArrowUp, Check } from "@/icons";
import { EASE, SPRING } from "@/lib/animations";
import { cn } from "@/lib/utils";
import type {
  FramingAngle,
  SynthesisFraming,
  SynthesisProject,
} from "@/types/synthesis";

const ANGLE_LABEL: Record<FramingAngle, string> = {
  build: "How you built it",
  impact: "What it did",
  growth: "What you learned",
};

export function BeatCuration({
  projects,
  curation,
  framings,
  onTier,
  onFraming,
  fetchFraming,
  onReorder,
  onDone,
}: {
  projects: SynthesisProject[];
  curation: Record<string, ProjectCuration>;
  framings: Record<string, SynthesisFraming>;
  onTier: (projectId: string, tier: CurationTier) => void;
  onFraming: (projectId: string, text: string | null) => void;
  fetchFraming: (projectId: string) => Promise<SynthesisFraming | null>;
  onReorder: (orderedIds: string[]) => void;
  onDone: () => void;
}) {
  // Index of the card being triaged. Once past the last, the deck is done and
  // only the foreground tray remains for ordering.
  const [cursor, setCursor] = useState(0);
  const [framingFor, setFramingFor] = useState<string | null>(null);
  const [framingLoading, setFramingLoading] = useState(false);

  const active = projects[cursor] ?? null;
  const triaged = cursor >= projects.length;

  const advance = () => {
    setFramingFor(null);
    setCursor((c) => c + 1);
  };

  const handlePush = (project: SynthesisProject) => {
    onTier(project.id, "foreground");
    advance();
  };
  const handleQuiet = (project: SynthesisProject) => {
    onTier(project.id, "quiet");
    advance();
  };

  const openReframe = async (project: SynthesisProject) => {
    onTier(project.id, "foreground");
    setFramingFor(project.id);
    if (!framings[project.id]) {
      setFramingLoading(true);
      await fetchFraming(project.id);
      setFramingLoading(false);
    }
  };

  // The foreground tray, ordered. Built from current curation state.
  const foreground = projects
    .filter((p) => curation[p.id]?.tier === "foreground")
    .sort(
      (a, b) => (curation[a.id]?.order ?? 0) - (curation[b.id]?.order ?? 0),
    );

  const move = (index: number, dir: -1 | 1) => {
    const next = [...foreground];
    const target = index + dir;
    if (target < 0 || target >= next.length) {
      return;
    }
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item!);
    onReorder(next.map((p) => p.id));
  };

  return (
    <div className="flex flex-col gap-9">
      <div className="flex flex-col gap-2">
        <p className="eyebrow">Shape it</p>
        <h2 className="text-[24px] font-semibold leading-tight tracking-tight text-foreground">
          {triaged ? "Order what leads" : "What goes up front?"}
        </h2>
        <p className="max-w-[34rem] text-[14px] leading-relaxed text-foreground-secondary">
          {triaged
            ? "The top one headlines your record. Everything you kept quiet stays — just out of the spotlight."
            : "Push the strong work forward. Keep the rest quiet — it's still on your record, just not front and center."}
        </p>
      </div>

      {/* Static position dots — never a progress meter. */}
      {!triaged && projects.length > 1 && (
        <div className="flex items-center gap-1.5" aria-hidden="true">
          {projects.map((p, i) => (
            <span
              key={p.id}
              className={cn(
                "h-1.5 rounded-full transition-all duration-200",
                i === cursor
                  ? "w-5 bg-foreground"
                  : i < cursor
                    ? "w-1.5 bg-foreground-tertiary"
                    : "w-1.5 bg-border",
              )}
            />
          ))}
        </div>
      )}

      {/* Active triage card */}
      {!triaged && active && (
        <AnimatePresence mode="wait">
          <m.div
            key={active.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: EASE.out }}
            className="rounded-card border border-border-strong bg-surface-elevated p-5"
          >
            <p className="text-[17px] font-semibold tracking-tight text-foreground">
              {active.title}
            </p>
            <p className="mt-2 text-[14px] leading-relaxed text-foreground-secondary">
              {curation[active.id]?.chosenFraming ?? active.description}
            </p>

            {/* Reframe options — appear in place, no empty text box. */}
            {framingFor === active.id && (
              <div className="mt-4 flex flex-col gap-2">
                <p className="text-[12px] font-medium text-foreground-secondary">
                  Pick the angle that&apos;s you:
                </p>
                {framingLoading && (
                  <p className="text-[13px] text-foreground-tertiary">
                    Writing a few ways to say it…
                  </p>
                )}
                {(framings[active.id]?.framings ?? []).map((f) => {
                  const selected =
                    curation[active.id]?.chosenFraming === f.text;
                  return (
                    <ChoiceCard
                      key={f.angle}
                      selected={selected}
                      title={ANGLE_LABEL[f.angle]}
                      description={f.text}
                      onClick={() =>
                        onFraming(active.id, selected ? null : f.text)
                      }
                    />
                  );
                })}
                {!framingLoading &&
                  (framings[active.id]?.framings ?? []).length === 0 && (
                    <p className="text-[13px] text-foreground-tertiary">
                      Couldn&apos;t draft framings — your description above
                      works fine. Push it forward.
                    </p>
                  )}
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => handlePush(active)}
              >
                Push forward
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => handleQuiet(active)}
              >
                Keep quiet
              </Button>
              {framingFor !== active.id && (
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  onClick={() => void openReframe(active)}
                >
                  Reframe
                </Button>
              )}
            </div>
          </m.div>
        </AnimatePresence>
      )}

      {/* Foreground tray — fills as cards are pushed; reorderable once triaged. */}
      {foreground.length > 0 && (
        <div className="flex flex-col gap-2.5">
          <p className="text-[11px] uppercase tracking-[0.14em] text-foreground-tertiary">
            Up front{foreground.length > 1 ? " — top to bottom" : ""}
          </p>
          <AnimatePresence initial={false}>
            {foreground.map((p, index) => (
              <m.div
                layout
                key={p.id}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={SPRING.default}
                className="flex items-center gap-3 rounded-card border border-border bg-card/40 px-3.5 py-2.5"
              >
                <span className="flex size-5 items-center justify-center rounded-badge bg-success/15 text-[11px] font-semibold tabular-nums text-success">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-foreground">
                  {p.title}
                </span>
                {index === 0 && (
                  <span className="flex items-center gap-1 text-[11px] font-medium text-success">
                    <Check className="size-3" strokeWidth={2.5} /> Headlines
                  </span>
                )}
                {triaged && foreground.length > 1 && (
                  <span className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      aria-label={`Move ${p.title} up`}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                      className="rounded-button p-1 text-foreground-tertiary transition-colors hover:text-foreground disabled:opacity-30 focus-blue"
                    >
                      <ArrowUp className="size-3.5" strokeWidth={1.8} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${p.title} down`}
                      disabled={index === foreground.length - 1}
                      onClick={() => move(index, 1)}
                      className="rounded-button p-1 text-foreground-tertiary transition-colors hover:text-foreground disabled:opacity-30 focus-blue"
                    >
                      <ArrowDown className="size-3.5" strokeWidth={1.8} />
                    </button>
                  </span>
                )}
              </m.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="primary"
          size="lg"
          disabled={!triaged || foreground.length === 0}
          onClick={onDone}
        >
          {foreground.length === 0 && triaged
            ? "Push at least one forward"
            : "Claim your record"}
        </Button>
        {!triaged && (
          <button
            type="button"
            onClick={() => setCursor(projects.length)}
            className="text-[13px] text-foreground-tertiary transition-colors hover:text-foreground-secondary focus-blue"
          >
            Push the rest forward &rarr;
          </button>
        )}
      </div>
    </div>
  );
}
