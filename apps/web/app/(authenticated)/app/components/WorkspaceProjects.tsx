"use client";

/**
 * WorkspaceProjects — the project-centric tend surface of `/app`.
 *
 * This is the calm-register mirror of the public record `/b/[handle]`: same
 * data, tend mode. It lands on YOUR PROJECTS (not the work-log stream), in one
 * ~1000px column, bands stacked. Curation tiers drive the layout exactly as
 * they do on the public page:
 *
 *  - `featured` → the strongest project, rendered FLAT at the top.
 *  - `foreground` → inspectable `Card variant="panel"` panels.
 *  - `quiet` → an inline, de-emphasized kept-quiet strip.
 *
 * A project card expands IN PLACE (Apple-style) into its full tending detail —
 * not a page jump. The collapse→expand swap is wrapped in the existing
 * `withViewTransition()` + `flushSync` against the packet's `vt-project-${id}`
 * name, so the card morphs into the detail panel.
 */

import { m, useAnimationControls, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Bot, Plus } from "lucide-react";
import { Link } from "next-view-transitions";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";

import type { LogEntry } from "../lib/workLog";
import { isProjectLive } from "../projects/projects-proof-triage";

import { ProjectDetailPanel } from "./ProjectDetailPanel";

import { CatchList, CatchItem } from "@/components/motion";
import { Badge, Button } from "@/components/ui-next";
import { EASE, microTransition, workspaceStagger } from "@/lib/animations";
import { vtProject, vtStyle } from "@/lib/continuity";
import { curateProjects } from "@/lib/curation";
import { withViewTransition } from "@/lib/viewTransitions";
import { BACKGROUND, BORDER } from "@/tokens/semantic/colors";
import type { Project, Vouch } from "@/types/domain";

// Ambient agent-presence flash values (REDESIGN-VISUAL "the moat surface").
// Blue is rationed to truth: this fires ONLY on a real agent write. Values come
// from tokens — never hardcoded hex/rgba.
const FLASH_BORDER = BORDER.success; // #4C86F4 (blue 400, legible on near-black)
const FLASH_FILL = BACKGROUND.success.subtle; // success.subtle (#2F73F0 @ 10%)
const FLASH_TRANSPARENT = "transparent"; // the settled / neutral state
const FLASH_HOLD_MS = 1200; // holds while the new entry staggers in
const FLASH_SETTLE_MS = 0.6; // settles back to neutral over 600ms (EASE.gentle)

function timeAgo(date: Date | string | undefined | null): string {
  if (!date) {
    return "";
  }
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  const seconds = Math.floor((Date.now() - d.getTime()) / 1000);
  if (seconds < 60) {
    return "just now";
  }
  if (seconds < 3600) {
    return `${Math.floor(seconds / 60)}m ago`;
  }
  if (seconds < 86400) {
    return `${Math.floor(seconds / 3600)}h ago`;
  }
  if (seconds < 604800) {
    return `${Math.floor(seconds / 86400)}d ago`;
  }
  return `${Math.floor(seconds / 604800)}w ago`;
}

// ─── Collapsed project card (inspectable object) ─────────────────────
// One Card variant="panel" with a hairline. The blue `● Live` dot is bound to
// projectUrlStatus === "live" — the rationed-blue truth signal, never decor.

function ProjectCard({
  project,
  flat,
  entryCount,
  hasAgentActivity,
  onOpen,
}: {
  project: Project;
  /** Featured tier renders flat (no card chrome) at the top. */
  flat?: boolean;
  entryCount: number;
  /** True when an agent has written work here — shows a persistent Bot glyph. */
  hasAgentActivity?: boolean;
  onOpen: () => void;
}) {
  // Live status: the URL-reachable truth, distinct from publish state. Prefer
  // the crawled projectUrlStatus; fall back to the work-live heuristic.
  const urlLive = project.projectUrlStatus === "live";
  const live = urlLive || isProjectLive(project);
  const signals = [
    entryCount > 0
      ? `${entryCount} ${entryCount === 1 ? "update" : "updates"}`
      : null,
    project.privacy === "public" ? "Public" : "Private",
    project.metricValue && project.metricLabel
      ? `${project.metricValue} ${project.metricLabel}`
      : null,
  ].filter((s): s is string => Boolean(s));

  const inner = (
    <div className="flex flex-col gap-3 text-left">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {live ? (
              <span
                className="size-1.5 shrink-0 rounded-full bg-primary"
                aria-hidden
              />
            ) : null}
            <h3
              className={
                flat
                  ? "text-[19px] font-semibold leading-tight text-foreground"
                  : "text-[16px] font-semibold leading-tight text-foreground"
              }
            >
              {project.title}
            </h3>
          </div>
          {live ? (
            <p className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.12em] text-primary">
              Live
            </p>
          ) : null}
        </div>
        <span className="flex shrink-0 items-center gap-1.5">
          {hasAgentActivity ? (
            <Bot
              size={13}
              strokeWidth={1.7}
              className="text-primary"
              aria-label="An agent has written work here"
            />
          ) : null}
          <span className="text-[11px] text-foreground-tertiary">
            {timeAgo(project.lastActiveAt)}
          </span>
        </span>
      </div>

      {project.description ? (
        <p
          className={`text-[13px] leading-6 text-foreground-secondary ${
            flat ? "" : "line-clamp-2"
          }`}
        >
          {project.description}
        </p>
      ) : null}

      {signals.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          {signals.map((signal) => (
            <Badge
              key={signal}
              variant="secondary"
              appearance="light"
              size="sm"
              className="bg-background text-[10px]"
            >
              {signal}
            </Badge>
          ))}
        </div>
      ) : null}
    </div>
  );

  if (flat) {
    // Featured renders flat — a band, not a card-in-a-card. The whole region is
    // the open affordance.
    return (
      <button
        type="button"
        onClick={onOpen}
        style={vtStyle(vtProject(project.id))}
        className="group w-full rounded-shell text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/45"
        aria-label={`Open ${project.title}`}
      >
        {inner}
        <span className="mt-3 inline-flex items-center gap-1 text-[12px] font-medium text-foreground-secondary transition-colors group-hover:text-foreground">
          Open project
          <ArrowUpRight size={13} strokeWidth={1.7} aria-hidden />
        </span>
      </button>
    );
  }

  // Inspectable object → a Card variant="panel" (hairline, no shadow). Rendered
  // as a button so the whole card opens it in place; styled directly because
  // Card itself doesn't take asChild.
  return (
    <button
      type="button"
      onClick={onOpen}
      style={vtStyle(vtProject(project.id))}
      className="w-full rounded-card border border-border bg-background p-4 text-left transition-colors hover:border-border-hover focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/45"
      aria-label={`Open ${project.title}`}
    >
      {inner}
    </button>
  );
}

// ─── Ambient agent-presence flash (the moat surface) ─────────────────
// On a real agent write the touched card's border goes blue + a faint blue
// fill over 120ms (microTransition), HOLDS ~1.2s while the new entry staggers
// in, then SETTLES back to neutral over 600ms (EASE.gentle). ONE enter, ONE
// settle — never a loop, pulse, or ping. Reduced-motion → no animation (the
// static card is acceptable; the new entry's persistent Bot glyph still marks
// provenance). Driven by a real SSE event, so blue stays rationed to truth.

function FlashWrapper({
  active,
  onSettled,
  reduceMotion,
  children,
}: {
  active: boolean;
  onSettled: () => void;
  reduceMotion: boolean;
  children: ReactNode;
}) {
  const controls = useAnimationControls();

  useEffect(() => {
    if (!active) {
      return;
    }
    if (reduceMotion) {
      // Respect reduced motion: no flash; settle immediately so state clears.
      onSettled();
      return;
    }
    let cancelled = false;
    void (async () => {
      // Enter: border + fill to blue over 120ms.
      await controls.start({
        borderColor: FLASH_BORDER,
        backgroundColor: FLASH_FILL,
        transition: microTransition,
      });
      // Hold ~1.2s while the new entry staggers in.
      await new Promise((r) => setTimeout(r, FLASH_HOLD_MS));
      if (cancelled) {
        return;
      }
      // Settle back to neutral over 600ms.
      await controls.start({
        borderColor: FLASH_TRANSPARENT,
        backgroundColor: FLASH_TRANSPARENT,
        transition: { duration: FLASH_SETTLE_MS, ease: EASE.gentle },
      });
      if (!cancelled) {
        onSettled();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [active, reduceMotion, controls, onSettled]);

  return (
    <m.div
      animate={controls}
      style={{
        borderColor: FLASH_TRANSPARENT,
        backgroundColor: FLASH_TRANSPARENT,
      }}
      className="-m-2 rounded-shell border border-transparent p-2"
    >
      {children}
    </m.div>
  );
}

// ─── Quiet strip row (de-emphasized, inline) ─────────────────────────

function QuietRow({
  project,
  onOpen,
}: {
  project: Project;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      style={vtStyle(vtProject(project.id))}
      className="flex w-full items-center justify-between gap-3 rounded-card px-3 py-2.5 text-left transition-colors hover:bg-muted/40 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/45"
      aria-label={`Open ${project.title}`}
    >
      <span className="min-w-0 truncate text-[13px] text-foreground-secondary">
        {project.title}
      </span>
      <ArrowUpRight
        size={13}
        strokeWidth={1.6}
        className="shrink-0 text-foreground-tertiary"
        aria-hidden
      />
    </button>
  );
}

interface WorkspaceProjectsProps {
  projects: Project[];
  vouches: Vouch[];
  /** All work-log entries, used to count + render per-project activity. */
  log: LogEntry[];
  builderHandle: string | null;
  /** Called after any write inside an expanded panel, to refresh app data. */
  onChanged: () => void;
  /** Opens the New Project modal. */
  onNewProject: () => void;
  /**
   * The project a live agent write just landed on (ambient presence). When set,
   * that one card flashes blue, holds, then settles. Real SSE event only — never
   * synthetic. `entryId` lets the new row carry the persistent Bot glyph.
   */
  agentFlash?: { projectId?: string; entryId: string } | null;
  /** Clears the flash once the touched card has settled. */
  onFlashSettled?: (entryId: string) => void;
}

export function WorkspaceProjects({
  projects,
  vouches,
  log,
  builderHandle,
  onChanged,
  onNewProject,
  agentFlash,
  onFlashSettled,
}: WorkspaceProjectsProps) {
  const reduceMotion = useReducedMotion();
  const [openId, setOpenId] = useState<string | null>(null);

  // Expand-in-place: wrap the open/close DOM swap in the existing view
  // transition so the card morphs into the detail panel against its shared
  // vt-project-${id} name. flushSync forces the DOM change inside the
  // transition callback (per withViewTransition's contract).
  const toggle = useCallback((id: string) => {
    withViewTransition(() => {
      flushSync(() => {
        setOpenId((current) => (current === id ? null : id));
      });
    });
  }, []);

  const {
    featured: curatedFeatured,
    foreground: foregroundAll,
    quiet,
  } = curateProjects(projects);
  // Mirror the public record: when nothing is explicitly featured, the
  // strongest foreground project leads as the featured packet so the workspace
  // always opens on a real anchor (and "what you tend is what you send").
  const featured = curatedFeatured ?? foregroundAll[0] ?? null;
  const foreground = foregroundAll.filter((p) => p.id !== featured?.id);

  const entryCountFor = useCallback(
    (id: string) => log.filter((e) => e.projectId === id).length,
    [log],
  );
  // Does this project carry any agent-written work? Drives the small persistent
  // blue Bot glyph — provenance that stays after the ambient flash fades.
  const hasAgentActivityFor = useCallback(
    (id: string) =>
      log.some((e) => e.projectId === id && e.actor.kind === "agent"),
    [log],
  );

  const flashEntryId = agentFlash?.entryId ?? null;
  const settle = useCallback(() => {
    if (flashEntryId && onFlashSettled) {
      onFlashSettled(flashEntryId);
    }
  }, [flashEntryId, onFlashSettled]);

  // A project, whether collapsed (its card) or expanded (its detail panel).
  const renderProject = (project: Project, flat: boolean) => {
    const open = openId === project.id;
    const flashing = Boolean(agentFlash && agentFlash.projectId === project.id);
    const body = open ? (
      <m.div
        key={`${project.id}-detail`}
        initial={reduceMotion ? false : "initial"}
        animate="animate"
        variants={workspaceStagger}
        style={vtStyle(vtProject(project.id))}
      >
        <ProjectDetailPanel
          project={project}
          vouches={vouches.filter((v) => v.projectId === project.id)}
          entries={log.filter((e) => e.projectId === project.id)}
          builderHandle={builderHandle}
          flat={flat}
          onClose={() => toggle(project.id)}
          onChanged={onChanged}
        />
      </m.div>
    ) : (
      <ProjectCard
        key={project.id}
        project={project}
        flat={flat}
        entryCount={entryCountFor(project.id)}
        hasAgentActivity={hasAgentActivityFor(project.id)}
        onOpen={() => toggle(project.id)}
      />
    );

    return (
      <FlashWrapper
        key={`${project.id}-flash`}
        active={flashing}
        reduceMotion={Boolean(reduceMotion)}
        onSettled={settle}
      >
        {body}
      </FlashWrapper>
    );
  };

  if (projects.length === 0) {
    // Owner sparse state: one honest next step, never filler.
    return (
      <div className="flex flex-col items-start gap-4 rounded-shell border border-border/60 bg-muted/30 px-5 py-8">
        <div>
          <p className="text-[15px] font-medium text-foreground">
            Your record starts with one project.
          </p>
          <p className="mt-1 text-[13px] leading-6 text-foreground-secondary">
            Paste something you shipped — a repo, a live link, a doc — and it
            becomes the first project on the page you send.
          </p>
        </div>
        <Button leftIcon={<Plus size={14} />} onClick={onNewProject}>
          Add a project
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-12">
      {/* Featured packet — the strongest project, flat. When it's the ONLY
          project, it IS the projects section (no empty grid below). */}
      {featured ? (
        <section aria-label="Featured project">
          <p className="eyebrow mb-3">Featured</p>
          <CatchList>
            <CatchItem key={featured.id}>
              {renderProject(featured, openId !== featured.id)}
            </CatchItem>
          </CatchList>
        </section>
      ) : null}

      {/* Foreground grid — inspectable panels. Empty when the featured packet
          is the only project; the New affordance still travels with it. */}
      {foreground.length > 0 ? (
        <section aria-label="Projects">
          <div className="mb-3 flex items-end justify-between gap-4">
            <p className="eyebrow">More projects</p>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<Plus size={13} />}
              onClick={onNewProject}
            >
              New
            </Button>
          </div>
          <CatchList className="flex flex-col gap-4">
            {foreground.map((project) => (
              <CatchItem key={project.id}>
                {renderProject(project, false)}
              </CatchItem>
            ))}
          </CatchList>
        </section>
      ) : (
        <div>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<Plus size={13} />}
            onClick={onNewProject}
          >
            New project
          </Button>
        </div>
      )}

      {/* Quiet strip — de-emphasized, inline. */}
      {quiet.length > 0 ? (
        <section aria-label="Kept quiet">
          <p className="eyebrow mb-2">Kept quiet</p>
          <CatchList className="flex flex-col">
            {quiet.map((project) => (
              <CatchItem key={project.id}>
                {openId === project.id ? (
                  renderProject(project, false)
                ) : (
                  <QuietRow
                    project={project}
                    onOpen={() => toggle(project.id)}
                  />
                )}
              </CatchItem>
            ))}
          </CatchList>
        </section>
      ) : null}

      {builderHandle ? (
        <Link
          href={`/b/${builderHandle}`}
          className="self-start text-[12px] font-medium text-foreground-secondary underline-offset-4 transition-colors hover:text-foreground hover:underline"
        >
          See your public record
        </Link>
      ) : null}
    </div>
  );
}
