"use client";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Beat 3 — watch it work. Split column: the raw dump on the LEFT (the only Mono
// in the flow), the record assembling on the RIGHT off the ALREADY-COMPUTED
// cluster. Cards pop in one at a time (SPRING.default, staggerChildren 0.08).
//
// THE ONE LEGIT PULSE: as each card arrives, the raw spans it was built from
// flash blue[400] ~200ms then decay — a real read, marking provenance. No fake
// "Analyzing…", no looping spinner. If synthesis is still computing, we hold on
// a calm honest line (the slider beat already absorbed most of the latency).
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { AnimatePresence, m } from "framer-motion";
import { useEffect, useState } from "react";

import type { SynthesisStatus } from "./synthesisSession";

import { Button } from "@/components/ui-next";
import { EASE, SPRING } from "@/lib/animations";
import { cn } from "@/lib/utils";
import type { RawItem, SynthesisProject } from "@/types/synthesis";

const EVIDENCE_LABEL: Record<string, string> = {
  github: "repo",
  url: "live",
  pdf: "doc",
  image: "screenshot",
  text: "note",
};

function evidenceBadge(item: RawItem): string {
  return EVIDENCE_LABEL[item.type] ?? "source";
}

export function BeatWatch({
  status,
  projects,
  rawItems,
  reducedMotion,
  onDone,
}: {
  status: SynthesisStatus;
  projects: SynthesisProject[];
  rawItems: RawItem[];
  reducedMotion: boolean;
  /** All cards have landed → advance to the reveal. */
  onDone: () => void;
}) {
  // How many cluster cards have "arrived" so far. Drives the one-at-a-time pop
  // and the matching raw-span flash. Reduced motion reveals all at once.
  const [arrived, setArrived] = useState(reducedMotion ? projects.length : 0);
  // The raw item ids flashing right now (the legit pulse).
  const [flashing, setFlashing] = useState<Set<string>>(new Set());

  const ready = status === "ready" && projects.length > 0;

  // Choreograph the arrival off the finished array, once it's ready.
  useEffect(() => {
    if (!ready || reducedMotion) {
      return;
    }
    if (arrived >= projects.length) {
      return;
    }
    const project = projects[arrived];
    const timer = setTimeout(
      () => {
        // Flash this project's source spans (the real read), then decay.
        if (project) {
          setFlashing(new Set(project.sourceItemIds));
          setTimeout(() => setFlashing(new Set()), 200);
        }
        setArrived((n) => n + 1);
      },
      arrived === 0 ? 400 : 520,
    );
    return () => clearTimeout(timer);
  }, [ready, reducedMotion, arrived, projects]);

  const allArrived = ready && arrived >= projects.length;

  const itemsById = new Map(rawItems.map((i) => [i.id, i]));

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-2">
        <p className="eyebrow">Reading your work</p>
        <h2 className="text-[24px] font-semibold leading-tight tracking-tight text-foreground">
          {!ready
            ? "Pulling it together"
            : allArrived
              ? projects.length === 1
                ? "Found your project"
                : `Found ${projects.length} projects`
              : "Grouping what goes together"}
        </h2>
      </div>

      <div className="grid gap-8 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] md:gap-12">
        {/* LEFT — the raw dump (the only Mono). Spans flash on a real read. */}
        <div className="flex flex-col gap-2">
          <p className="mb-1 text-[11px] uppercase tracking-[0.14em] text-foreground-tertiary">
            What you gave it
          </p>
          <ul className="flex flex-col gap-1.5">
            {rawItems.map((item) => {
              const isFlashing = flashing.has(item.id);
              return (
                <li
                  key={item.id}
                  className={cn(
                    "truncate rounded-input border px-2.5 py-1.5 font-mono text-[12px] transition-colors duration-200",
                    isFlashing
                      ? "border-[#4C86F4] bg-[#4C86F4]/10 text-foreground"
                      : "border-transparent text-foreground-tertiary",
                  )}
                >
                  {item.sourceUrl ?? item.title}
                </li>
              );
            })}
          </ul>
        </div>

        {/* RIGHT — the record assembling. Cards pop one at a time. */}
        <div className="flex min-h-[180px] flex-col gap-3">
          {!ready && (
            <p className="text-[14px] text-foreground-secondary">
              {status === "unavailable" || status === "failed"
                ? "Couldn't auto-group this one — you'll shape it by hand next."
                : "Reading what you shipped…"}
            </p>
          )}
          <AnimatePresence initial={false}>
            {projects.slice(0, arrived).map((project) => {
              const sources = project.sourceItemIds
                .map((id) => itemsById.get(id))
                .filter((i): i is RawItem => Boolean(i));
              return (
                <m.div
                  key={project.id}
                  initial={reducedMotion ? false : { scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={SPRING.default}
                  className="rounded-card border border-border bg-card/40 p-4"
                >
                  <p className="text-[15px] font-semibold tracking-tight text-foreground">
                    {project.title}
                  </p>
                  {project.description && (
                    <m.p
                      initial={reducedMotion ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{
                        duration: 0.3,
                        delay: 0.12,
                        ease: EASE.out,
                      }}
                      className="mt-1.5 text-[13px] leading-relaxed text-foreground-secondary"
                    >
                      {project.description}
                    </m.p>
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
                          {evidenceBadge(item)}
                        </a>
                      ))}
                    </div>
                  )}
                </m.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="primary"
          size="lg"
          disabled={!ready}
          onClick={onDone}
        >
          {allArrived ? "See the read" : "Skip ahead"}
        </Button>
      </div>
    </div>
  );
}
