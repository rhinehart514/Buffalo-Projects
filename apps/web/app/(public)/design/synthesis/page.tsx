"use client";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// /design/synthesis — the WOW-REGISTER preview harness (dev / design pass).
//
// The synthesis session's cinematic beats only run when /api/artifacts/synthesis
// returns clustered projects — which needs Gemini + Claude keys and a full
// paste→compute round-trip. That makes the "wow" impossible to JUDGE at both
// widths and both densities, which is exactly what TASK.md's bar demands.
//
// This route mounts the REAL beat components (the same ones screen.tsx drives)
// inside the REAL SynthesisScroll shell, fed by fixtures. No LLM calls. Switch
// beat · density (steady / sparse) · register, and replay the choreography.
// It is a critique surface, not a product surface — chrome is labelled DEV.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useMemo, useState } from "react";

import { BeatCuration } from "../../../(auth)/join/BeatCuration";
import { BeatReveal } from "../../../(auth)/join/BeatReveal";
import { BeatSlider } from "../../../(auth)/join/BeatSlider";
import { BeatWatch } from "../../../(auth)/join/BeatWatch";
import { SynthesisScroll } from "../../../(auth)/join/SynthesisScroll";
import type {
  CurationTier,
  ProjectCuration,
} from "../../../(auth)/join/synthesisSession";

import { cn } from "@/lib/utils";
import type {
  RawItem,
  SynthesisFraming,
  SynthesisIdentity,
  SynthesisProject,
} from "@/types/synthesis";

// ── Fixtures ──────────────────────────────────────────────────────────
// A faithful, civic-leaning Buffalo builder — multi-source projects so the
// provenance flash + clustering read as real. SPARSE drops to one project and
// trips the honesty valve (needsQuestion).

const STEADY_ITEMS: RawItem[] = [
  {
    id: "r1",
    type: "github",
    title: "buffalo-transit-live",
    description: "Real-time NFTA Metro arrivals from the open GTFS feed.",
    sourceUrl: "https://github.com/jacobrhinehart/buffalo-transit-live",
    metadata: {
      topics: ["typescript", "gtfs", "civic"],
    } as RawItem["metadata"],
  },
  {
    id: "r2",
    type: "url",
    title: "buffalotransit.live",
    description: "The deployed app.",
    sourceUrl: "https://buffalotransit.live",
  },
  {
    id: "r3",
    type: "text",
    title: "Rebuilding the NFTA arrivals feed (blog post)",
    description: "How I reverse-engineered the realtime feed over a weekend.",
  },
  {
    id: "r4",
    type: "github",
    title: "wny-grant-tracker",
    description: "Scrapes and dedupes open WNY grant deadlines.",
    sourceUrl: "https://github.com/jacobrhinehart/wny-grant-tracker",
    metadata: { topics: ["python", "civic", "data"] } as RawItem["metadata"],
  },
  {
    id: "r5",
    type: "url",
    title: "wnygrants.org",
    description: "Live grant board.",
    sourceUrl: "https://wnygrants.org",
  },
  {
    id: "r6",
    type: "text",
    title: "Civic Data Workshop — talk notes",
    description: "Talk I gave at the Buffalo Open Data meetup.",
  },
];

const STEADY_PROJECTS: SynthesisProject[] = [
  {
    id: "p1",
    title: "Buffalo Transit Live",
    description:
      "A real-time NFTA Metro arrivals board built on the open GTFS feed — repo, a live deploy, and the build write-up.",
    sourceItemIds: ["r1", "r2", "r3"],
    evidenceTrack: "code",
    tags: ["civic", "typescript", "transit"],
    confidence: 0.92,
  },
  {
    id: "p2",
    title: "WNY Grant Tracker",
    description:
      "Scrapes and dedupes open Western New York grant deadlines into one live board.",
    sourceItemIds: ["r4", "r5"],
    evidenceTrack: "product",
    tags: ["civic", "python", "data"],
    confidence: 0.81,
  },
  {
    id: "p3",
    title: "Civic Data Workshop",
    description: "A talk on making Buffalo's public data usable.",
    sourceItemIds: ["r6"],
    evidenceTrack: "service",
    tags: ["talk", "civic"],
    confidence: 0.64,
  },
];

const STEADY_IDENTITY = (register: number): SynthesisIdentity => ({
  register,
  throughLine: "You turn Buffalo's public data into tools people can use.",
  stats: [
    { label: "things shipped", value: "6" },
    { label: "busiest stretch", value: "March" },
    { label: "projects", value: "3" },
  ],
  needsQuestion: false,
});

const SPARSE_ITEMS: RawItem[] = [
  {
    id: "r1",
    type: "github",
    title: "buffalo-transit-live",
    description: "Real-time NFTA Metro arrivals from the open GTFS feed.",
    sourceUrl: "https://github.com/jacobrhinehart/buffalo-transit-live",
  },
];

const SPARSE_PROJECTS: SynthesisProject[] = [
  {
    id: "p1",
    title: "Buffalo Transit Live",
    description:
      "A real-time NFTA Metro arrivals board built on the open GTFS feed.",
    sourceItemIds: ["r1"],
    evidenceTrack: "code",
    tags: ["civic", "typescript"],
    confidence: 0.7,
  },
];

// Honesty valve: one project, thin signal → ask, never fabricate a persona.
const SPARSE_IDENTITY: SynthesisIdentity = {
  register: 0.2,
  throughLine: "",
  stats: [],
  needsQuestion: true,
  question: "What's the one thing you most want this record to show?",
};

const FIXTURE_FRAMINGS: Record<string, SynthesisFraming> = {
  p1: {
    projectId: "p1",
    framings: [
      {
        angle: "build",
        text: "Reverse-engineered the NFTA realtime feed and shipped a live arrivals board.",
      },
      {
        angle: "impact",
        text: "Gave Buffalo riders a faster way to see when the next Metro actually arrives.",
      },
      {
        angle: "growth",
        text: "Learned to wrangle messy public GTFS data into something dependable.",
      },
    ],
  },
};

// ── Local curation state (mirrors synthesisSession defaults) ───────────

function defaultCuration(index: number): ProjectCuration {
  return { tier: "foreground", chosenFraming: null, order: index };
}

type Beat = "slider" | "watch" | "reveal" | "curation";
type Density = "steady" | "sparse";

const BEATS: { id: Beat; label: string }[] = [
  { id: "slider", label: "2 · Slider" },
  { id: "watch", label: "3 · Watch" },
  { id: "reveal", label: "4 · Reveal" },
  { id: "curation", label: "5 · Curation" },
];

export default function SynthesisPreviewPage() {
  const reducedMotion = useReducedMotion() ?? false;

  // The wow register is chrome-stripped — in production /join runs under the
  // (auth) layout with no site nav. This preview lives under (public), so hide
  // the global header/footer for the lifetime of the harness to match fidelity.
  useEffect(() => {
    const style = document.createElement("style");
    style.dataset["synthesisPreview"] = "true";
    style.textContent = "header, footer { display: none !important; }";
    document.head.appendChild(style);
    return () => {
      style.remove();
    };
  }, []);

  const [beat, setBeat] = useState<Beat>("watch");
  const [density, setDensity] = useState<Density>("steady");
  const [register, setRegister] = useState(0.3);
  const [intent, setIntent] = useState<string | null>(null);
  const [questionAnswer, setQuestionAnswer] = useState("");
  // Bumped to remount the active beat and replay its choreography.
  const [replay, setReplay] = useState(0);

  const projects = density === "steady" ? STEADY_PROJECTS : SPARSE_PROJECTS;
  const rawItems = density === "steady" ? STEADY_ITEMS : SPARSE_ITEMS;
  const identity =
    density === "steady" ? STEADY_IDENTITY(register) : SPARSE_IDENTITY;

  // Curation deck working state — keyed to the active project set.
  const [curation, setCuration] = useState<Record<string, ProjectCuration>>(
    () =>
      Object.fromEntries(
        STEADY_PROJECTS.map((p, i) => [p.id, defaultCuration(i)]),
      ),
  );
  const [framings, setFramings] = useState<Record<string, SynthesisFraming>>(
    {},
  );

  const resetCuration = useCallback((next: SynthesisProject[]) => {
    setCuration(
      Object.fromEntries(next.map((p, i) => [p.id, defaultCuration(i)])),
    );
    setFramings({});
  }, []);

  const setTier = useCallback((projectId: string, tier: CurationTier) => {
    setCuration((current) => {
      const existing = current[projectId] ?? defaultCuration(0);
      return { ...current, [projectId]: { ...existing, tier } };
    });
  }, []);

  const setFraming = useCallback((projectId: string, text: string | null) => {
    setCuration((current) => {
      const existing = current[projectId] ?? defaultCuration(0);
      return { ...current, [projectId]: { ...existing, chosenFraming: text } };
    });
  }, []);

  const reorderForeground = useCallback((orderedIds: string[]) => {
    setCuration((current) => {
      const next = { ...current };
      orderedIds.forEach((id, index) => {
        const entry = next[id];
        if (entry) {
          next[id] = { ...entry, order: index };
        }
      });
      return next;
    });
  }, []);

  const fetchFraming = useCallback(
    (projectId: string): Promise<SynthesisFraming | null> => {
      const fixture = FIXTURE_FRAMINGS[projectId] ?? null;
      if (fixture) {
        setFramings((current) => ({ ...current, [projectId]: fixture }));
      }
      return Promise.resolve(fixture);
    },
    [],
  );

  const onDensityChange = useCallback(
    (next: Density) => {
      setDensity(next);
      resetCuration(next === "steady" ? STEADY_PROJECTS : SPARSE_PROJECTS);
      setReplay((n) => n + 1);
    },
    [resetCuration],
  );

  const beatKey = `${beat}-${density}-${replay}`;

  const body = useMemo(() => {
    switch (beat) {
      case "slider":
        return (
          <BeatSlider
            register={register}
            onRegisterChange={setRegister}
            intent={intent}
            onIntentChange={setIntent}
            onContinue={() => setBeat("watch")}
          />
        );
      case "watch":
        return (
          <BeatWatch
            status="ready"
            projects={projects}
            rawItems={rawItems}
            reducedMotion={reducedMotion}
            onDone={() => setBeat("reveal")}
          />
        );
      case "reveal":
        return (
          <BeatReveal
            identity={identity}
            name="Jacob Rhinehart"
            handle="jacobrhinehart"
            reducedMotion={reducedMotion}
            questionAnswer={questionAnswer}
            onAnswerChange={setQuestionAnswer}
            onContinue={() => setBeat("curation")}
          />
        );
      case "curation":
        return (
          <BeatCuration
            projects={projects}
            curation={curation}
            framings={framings}
            onTier={setTier}
            onFraming={setFraming}
            fetchFraming={fetchFraming}
            onReorder={reorderForeground}
            onDone={() => setReplay((n) => n + 1)}
          />
        );
      default:
        return null;
    }
    // beatKey forces a fresh mount so choreography replays.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    beat,
    beatKey,
    register,
    intent,
    projects,
    rawItems,
    reducedMotion,
    identity,
    questionAnswer,
    curation,
    framings,
    setTier,
    setFraming,
    fetchFraming,
    reorderForeground,
  ]);

  return (
    <div className="relative">
      {/* DEV control bar — explicitly NOT product chrome. */}
      <div className="fixed left-4 top-4 z-[80] flex max-w-[calc(100vw-2rem)] flex-wrap items-center gap-x-4 gap-y-2 rounded-card border border-border bg-card/85 px-3 py-2 backdrop-blur-xl">
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-tertiary">
          dev · wow preview
        </span>

        <div className="flex items-center gap-1">
          {BEATS.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                setBeat(b.id);
                setReplay((n) => n + 1);
              }}
              className={cn(
                "rounded-button px-2 py-1 text-[12px] transition-colors focus-blue",
                beat === b.id
                  ? "bg-success/15 text-success"
                  : "text-foreground-tertiary hover:text-foreground",
              )}
            >
              {b.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          {(["steady", "sparse"] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => onDensityChange(d)}
              className={cn(
                "rounded-button px-2 py-1 text-[12px] capitalize transition-colors focus-blue",
                density === d
                  ? "bg-foreground/10 text-foreground"
                  : "text-foreground-tertiary hover:text-foreground",
              )}
            >
              {d}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2 text-[12px] text-foreground-tertiary">
          register
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(register * 100)}
            onChange={(e) => setRegister(Number(e.target.value) / 100)}
            className="h-1 w-20 cursor-pointer accent-[#2F73F0]"
            aria-label="Register"
          />
          <span className="w-7 font-mono tabular-nums text-foreground-secondary">
            {register.toFixed(2)}
          </span>
        </label>

        <button
          type="button"
          onClick={() => setReplay((n) => n + 1)}
          className="rounded-button px-2 py-1 text-[12px] text-foreground-tertiary transition-colors hover:text-foreground focus-blue"
        >
          ↻ Replay
        </button>
      </div>

      <div className="fixed inset-0 z-[60] overflow-y-auto">
        <SynthesisScroll beatKey={beatKey} onSkip={null}>
          {body}
        </SynthesisScroll>
      </div>
    </div>
  );
}
