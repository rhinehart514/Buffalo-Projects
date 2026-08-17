"use client";

import { AnimatePresence, m } from "framer-motion";
import {
  ArrowUpRight,
  Check,
  GitBranch,
  Plug,
  Plus,
  Send,
  Terminal,
} from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Surface } from "@/components/ui/Surface";

// ── GREENFIELD: the authenticated inside, rebuilt clean around the research
// floor (one record-object · edit-in-place · one vocabulary for people and
// agents) on the spine the founder named: PROJECTS and the STATE OF WHERE THE
// WORK IS AT. Two modes of ONE object: TEND (you edit it) and PREVIEW (how a
// stranger sees it) — proving "what you tend is what you send." A project opens
// IN PLACE. Sources are first-class (the mechanism of "fills itself"). Honest
// sample data, real ui primitives + tokens, blue rationed to live/next/
// focus. Noindexed prototype route — does not touch the live app.

const EASE = [0.22, 1, 0.36, 1] as const;
const T = { duration: 0.22, ease: EASE };

const STAGES = [
  "idea",
  "research",
  "planning",
  "building",
  "testing",
  "launching",
  "scaling",
] as const;
type Stage = (typeof STAGES)[number];

type Actor = "you" | "your agent" | "Alan Soto";
interface Beat {
  shipped: string;
  next?: string;
  when: string;
  by: Actor;
  source: string;
}
interface SourceState {
  label: string;
  detail: string;
  state: "connected" | "idle";
  icon: typeof GitBranch;
}
interface Project {
  id: string;
  title: string;
  stage: Stage;
  live: boolean;
  now: string;
  nowWhen: string;
  nowBy: Actor;
  next: string;
  evidence: string;
  beats: Beat[];
  sources: SourceState[];
  vouch?: { by: string; role: string; what: string };
}

const IDENTITY = {
  name: "Jordan Rivera",
  track: "Builder",
  location: "Buffalo, NY",
  oneLiner: "Civic-tech builder shipping tools for Buffalo nonprofits.",
};

const PROJECTS: Project[] = [
  {
    id: "civic-map",
    title: "Civic Signal Map",
    stage: "launching",
    live: true,
    now: "Wired Buffalo open-data feeds into one live map view",
    nowWhen: "2d ago",
    nowBy: "you",
    next: "Wire the Buffalo alerts feed into the map",
    evidence: "Deployed · GitHub · 41 commits",
    beats: [
      {
        shipped: "Wired Buffalo open-data feeds into one live map view",
        next: "Wire the Buffalo alerts feed into the map",
        when: "2d ago",
        by: "you",
        source: "GitHub",
      },
      {
        shipped: "Shipped the first readable map of civic signals",
        when: "Apr 28",
        by: "you",
        source: "GitHub",
      },
    ],
    sources: [
      {
        label: "GitHub",
        detail: "civic-signal-map · 41 commits",
        state: "connected",
        icon: GitBranch,
      },
      {
        label: "Live URL",
        detail: "civic-signal-map.vercel.app",
        state: "connected",
        icon: Plug,
      },
    ],
  },
  {
    id: "pantry",
    title: "Pantry Intake Rebuild",
    stage: "building",
    live: false,
    now: "Cut the duplicate intake step after a mentor session",
    nowWhen: "5d ago",
    nowBy: "you",
    next: "Rework the volunteer hand-off flow",
    evidence: "Doc · witnessed by Alan Soto",
    beats: [
      {
        shipped: "Cut the duplicate intake step after a mentor session",
        next: "Rework the volunteer hand-off flow",
        when: "5d ago",
        by: "you",
        source: "Manual",
      },
    ],
    sources: [
      {
        label: "Doc",
        detail: "Pasted scope + notes",
        state: "connected",
        icon: Terminal,
      },
    ],
    vouch: {
      by: "Alan Soto",
      role: "President, MakeOpenSource",
      what: "Watched Jordan rebuild the pantry intake over three sessions.",
    },
  },
  {
    id: "mcp",
    title: "Buffalo Projects MCP",
    stage: "scaling",
    live: true,
    now: "Released idempotent milestone aggregation",
    nowWhen: "9h ago",
    nowBy: "your agent",
    next: "Publish to the npm registry",
    evidence: "Live · GitHub · TypeScript",
    beats: [
      {
        shipped: "Released idempotent milestone aggregation",
        next: "Publish to the npm registry",
        when: "9h ago",
        by: "your agent",
        source: "MCP",
      },
      {
        shipped: "First working agent read+write of the record",
        when: "3d ago",
        by: "you",
        source: "GitHub",
      },
    ],
    sources: [
      {
        label: "GitHub",
        detail: "buffalo-projects-tools",
        state: "connected",
        icon: GitBranch,
      },
      {
        label: "MCP",
        detail: "Your agent writes work here",
        state: "connected",
        icon: Plug,
      },
    ],
  },
];

// What feeds the WHOLE record — first-class, promoted out of settings.
const RECORD_SOURCES: SourceState[] = [
  {
    label: "GitHub",
    detail: "Commits + releases become work",
    state: "connected",
    icon: GitBranch,
  },
  {
    label: "MCP",
    detail: "Your agent reads + writes the record",
    state: "connected",
    icon: Plug,
  },
  {
    label: "CLI",
    detail: "Log work from the terminal",
    state: "idle",
    icon: Terminal,
  },
];

/** The state spine — seven-stage pipeline, current position marked. Blue is
 *  NOT spent here; it's rationed for live + the forward edge. */
function StageSpine({ stage }: { stage: Stage }) {
  const idx = STAGES.indexOf(stage);
  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-1.5" aria-hidden>
        {STAGES.map((s, i) => (
          <span
            key={s}
            className={
              i === idx
                ? "h-1.5 w-6 rounded-full bg-foreground"
                : i < idx
                  ? "h-1.5 w-3 rounded-full bg-foreground/40"
                  : "h-1.5 w-3 rounded-full bg-muted"
            }
          />
        ))}
      </div>
      <span className="text-[12px] font-medium capitalize text-foreground-secondary">
        {stage}
      </span>
    </div>
  );
}

function LiveBadge({ live }: { live: boolean }) {
  return live ? (
    <Badge variant="success" appearance="light" size="sm">
      <span className="mr-1.5 inline-block size-1.5 rounded-full bg-success align-middle" />
      Live
    </Badge>
  ) : (
    <Badge variant="secondary" appearance="ghost" size="sm">
      In progress
    </Badge>
  );
}

function ActorChip({ by, source }: { by: Actor; source: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] text-foreground-secondary">
      <span>{by}</span>
      <span aria-hidden>·</span>
      <span className="font-[family-name:var(--font-geist-mono)] text-[11px] uppercase tracking-wide">
        {source}
      </span>
    </span>
  );
}

// ── A project in TEND mode: collapsed = its state; expands IN PLACE to the
// work beats, sources, and vouch. No route change. ──
function ProjectStateCard({
  project,
  open,
  onToggle,
}: {
  project: Project;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <Surface
      variant="panel"
      radius="xl"
      padding="lg"
      className="flex flex-col gap-5"
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex flex-col gap-5 rounded-card text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-success/35 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-3">
            <h3 className="truncate text-[15px] font-semibold text-foreground">
              {project.title}
            </h3>
            <StageSpine stage={project.stage} />
          </div>
          <LiveBadge live={project.live} />
        </div>

        <div className="flex flex-col gap-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
            Now
          </p>
          <p className="text-[14px] leading-relaxed text-foreground">
            {project.now}
          </p>
          <div className="flex items-center gap-2">
            <span className="text-[12px] text-foreground-secondary">
              {project.nowWhen}
            </span>
            <span aria-hidden className="text-foreground-secondary">
              ·
            </span>
            <ActorChip
              by={project.nowBy}
              source={project.beats[0]?.source ?? "Manual"}
            />
          </div>
          <p className="mt-1 flex items-baseline gap-2 text-[13px] leading-relaxed">
            <span className="font-medium text-success">Next</span>
            <span className="text-foreground">{project.next}</span>
          </p>
        </div>
      </button>

      {/* In-place depth — the work beats, sources, vouch. */}
      <AnimatePresence initial={false}>
        {open && (
          <m.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={T}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-6 border-t border-border pt-5">
              <section className="flex flex-col gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
                  Work
                </p>
                <ol className="flex flex-col gap-3">
                  {project.beats.map((b, i) => (
                    <li key={i} className="flex flex-col gap-1">
                      <p className="text-[13px] leading-relaxed text-foreground">
                        {b.shipped}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[12px] text-foreground-secondary">
                          {b.when}
                        </span>
                        <span aria-hidden className="text-foreground-secondary">
                          ·
                        </span>
                        <ActorChip by={b.by} source={b.source} />
                      </div>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="flex flex-col gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
                  Sources
                </p>
                <div className="flex flex-wrap gap-2">
                  {project.sources.map((s) => {
                    const Icon = s.icon;
                    return (
                      <span
                        key={s.label}
                        className="inline-flex items-center gap-2 rounded-control border border-border px-2.5 py-1.5"
                      >
                        <Icon
                          size={14}
                          strokeWidth={1.8}
                          className={
                            s.state === "connected"
                              ? "text-success"
                              : "text-foreground-secondary"
                          }
                        />
                        <span className="text-[12px] text-foreground">
                          {s.label}
                        </span>
                        <span className="text-[12px] text-foreground-secondary">
                          {s.detail}
                        </span>
                      </span>
                    );
                  })}
                </div>
              </section>

              {project.vouch && (
                <section className="flex flex-col gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
                    Witnessed
                  </p>
                  <p className="text-[13px] leading-relaxed text-foreground">
                    “{project.vouch.what}”
                  </p>
                  <p className="text-[12px] text-foreground-secondary">
                    {project.vouch.by} · {project.vouch.role}
                  </p>
                </section>
              )}

              <div className="flex gap-2">
                <Button variant="secondary" size="sm">
                  Add an update
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  rightIcon={<ArrowUpRight size={14} />}
                >
                  Open project
                </Button>
              </div>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </Surface>
  );
}

// ── PREVIEW mode: the SAME object, read-only, identity foregrounded — how a
// stranger sees it. Proves "what you tend is what you send." ──
function PreviewRecord() {
  const live = PROJECTS.filter((p) => p.live).length;
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {IDENTITY.name}
        </h1>
        <p className="text-[13px] text-foreground-secondary">
          {IDENTITY.track} · {IDENTITY.location}
        </p>
        <p className="max-w-[60ch] text-[14px] leading-relaxed text-foreground">
          {IDENTITY.oneLiner}
        </p>
        <p className="text-[12px] text-foreground-secondary">
          {PROJECTS.length} projects · {live} live
        </p>
      </header>
      <div className="flex flex-col gap-4">
        {PROJECTS.map((p) => (
          <Surface
            key={p.id}
            variant="panel"
            radius="xl"
            padding="lg"
            className="flex flex-col gap-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 flex-col gap-3">
                <h3 className="truncate text-[15px] font-semibold text-foreground">
                  {p.title}
                </h3>
                <StageSpine stage={p.stage} />
              </div>
              <LiveBadge live={p.live} />
            </div>
            <p className="text-[14px] leading-relaxed text-foreground">
              {p.now}
            </p>
            <span className="text-[12px] text-foreground-secondary">
              {p.evidence}
            </span>
          </Surface>
        ))}
      </div>
    </div>
  );
}

function ModeToggle({
  mode,
  onChange,
}: {
  mode: "tend" | "preview";
  onChange: (m: "tend" | "preview") => void;
}) {
  return (
    <div className="inline-flex items-center gap-1 rounded-control border border-border p-1">
      {(["tend", "preview"] as const).map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => onChange(m)}
          aria-pressed={mode === m}
          className={
            mode === m
              ? "rounded-overlay bg-muted px-3 py-1 text-[12px] font-medium capitalize text-foreground"
              : "rounded-overlay px-3 py-1 text-[12px] font-medium capitalize text-foreground-secondary transition-colors hover:text-foreground"
          }
        >
          {m}
        </button>
      ))}
    </div>
  );
}

function SourcesPanel() {
  return (
    <section className="flex flex-col gap-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
        Sources · what fills your record
      </p>
      <div className="grid gap-2 sm:grid-cols-3">
        {RECORD_SOURCES.map((s) => {
          const Icon = s.icon;
          return (
            <Surface
              key={s.label}
              variant="panel"
              radius="lg"
              padding="md"
              className="flex items-start gap-3"
            >
              <Icon
                size={16}
                strokeWidth={1.8}
                className={
                  s.state === "connected"
                    ? "mt-0.5 text-success"
                    : "mt-0.5 text-foreground-secondary"
                }
              />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="flex items-center gap-1.5 text-[13px] font-medium text-foreground">
                  {s.label}
                  {s.state === "connected" && (
                    <Check
                      size={13}
                      strokeWidth={2.2}
                      className="text-success"
                    />
                  )}
                </span>
                <span className="text-[12px] leading-snug text-foreground-secondary">
                  {s.detail}
                </span>
              </span>
            </Surface>
          );
        })}
      </div>
    </section>
  );
}

export default function AppPrototypePage() {
  const [mode, setMode] = useState<"tend" | "preview">("tend");
  const [openId, setOpenId] = useState<string | null>("civic-map");
  const live = PROJECTS.filter((p) => p.live).length;

  return (
    <div className="mx-auto w-full max-w-[920px] px-4 pb-24 pt-12 sm:px-6">
      {/* Identity bar — compact in tend mode; the mode toggle is the one
          control that proves the surface is ONE object in two modes. */}
      <div className="flex items-center justify-between gap-4 pb-8">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-[13px] font-semibold text-foreground ring-1 ring-inset ring-border">
            {IDENTITY.name.charAt(0)}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[14px] font-semibold text-foreground">
              {IDENTITY.name}
            </span>
            <span className="block truncate text-[12px] text-foreground-secondary">
              {IDENTITY.track} · {IDENTITY.location}
            </span>
          </span>
        </div>
        <div className="flex items-center gap-3">
          <ModeToggle mode={mode} onChange={setMode} />
          {mode === "preview" && (
            <Button size="sm" leftIcon={<Send size={14} />}>
              Send
            </Button>
          )}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {mode === "tend" ? (
          <m.div
            key="tend"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={T}
          >
            <header className="flex flex-col gap-3 pb-9">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                Where your work is at
              </h1>
              <p className="text-[13px] text-foreground-secondary">
                {PROJECTS.length} projects in motion · {live} live
              </p>
            </header>

            <div className="flex flex-col gap-4">
              {PROJECTS.map((p) => (
                <ProjectStateCard
                  key={p.id}
                  project={p}
                  open={openId === p.id}
                  onToggle={() => setOpenId(openId === p.id ? null : p.id)}
                />
              ))}

              <button
                type="button"
                className="rounded-shell border border-dashed border-border px-4 py-5 text-left text-[13px] text-foreground-secondary transition-colors hover:border-border-hover hover:bg-muted/40 hover:text-foreground"
              >
                <span className="inline-flex items-center gap-2">
                  <Plus size={15} strokeWidth={1.8} />
                  Start a project
                </span>
              </button>
            </div>

            <div className="mt-12">
              <SourcesPanel />
            </div>
          </m.div>
        ) : (
          <m.div
            key="preview"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={T}
          >
            <PreviewRecord />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
