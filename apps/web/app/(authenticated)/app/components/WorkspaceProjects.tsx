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
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";

import {
  projectEvidenceLine,
  projectNext,
  projectNow,
  projectStage,
} from "../lib/recordCardProps";
import type { LogEntry } from "../lib/workLog";

import { ProjectDetailPanel } from "./ProjectDetailPanel";
import { ProjectStateBlock } from "./ProjectStateBlock";

import { CatchList, CatchItem } from "@/components/motion";
import { AddNextSlot, Badge, Button } from "@/components/ui-next";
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

// ─── Collapsed project card (inspectable object) ─────────────────────
// A Card variant="panel" with a hairline that surfaces the STATE of the work
// collapsed: a single two-state badge (Live / In progress — every project
// declares its state), the stage spine, the "Now" beat with actor/source
// provenance, and the rationed-blue "Next" edge. Blue is spent only on Live and
// Next; everything else is neutral ink.

function ProjectCard({
  project,
  flat,
  entries,
  hasAgentActivity,
  open,
  controls,
  onOpen,
}: {
  project: Project;
  /** Featured tier renders flat (no card chrome) at the top. */
  flat?: boolean;
  /** This project's work-log rows, newest-first. */
  entries: LogEntry[];
  /** True when an agent has written work here — shows a persistent Bot glyph. */
  hasAgentActivity?: boolean;
  /** Controlled expanded state, for aria-expanded. */
  open: boolean;
  /** The id of the panel this toggle controls, for aria-controls. */
  controls: string;
  onOpen: () => void;
}) {
  const now = projectNow(entries);
  const next = projectNext(project);
  const stage = projectStage(project);
  const evidenceLine = projectEvidenceLine(project, entries);
  // Every project declares ONE neutral live-state fact: live (rationed blue) or
  // in progress (neutral). Double-stating "Live" as a dot AND a label is gone.
  const live = project.projectUrlStatus === "live";

  const inner = (
    <div className="flex flex-col gap-4 text-left">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3
            className={
              flat
                ? "text-[17px] font-semibold leading-tight text-foreground"
                : "text-[16px] font-semibold leading-tight text-foreground"
            }
          >
            {project.title}
          </h3>
          {evidenceLine ? (
            <p className="mt-1 text-[12px] text-foreground-tertiary">
              {evidenceLine}
            </p>
          ) : null}
        </div>
        <span className="flex shrink-0 items-center gap-2">
          {hasAgentActivity ? (
            <Bot
              size={13}
              strokeWidth={1.7}
              className="text-primary"
              aria-label="An agent has written work here"
            />
          ) : null}
          <Badge
            variant={live ? "success" : "secondary"}
            appearance={live ? "light" : "ghost"}
            size="sm"
          >
            {live ? (
              <span
                aria-hidden
                className="mr-1.5 inline-block size-1.5 rounded-full bg-success align-middle"
              />
            ) : null}
            {live ? "Live" : "In progress"}
          </Badge>
        </span>
      </div>

      <ProjectStateBlock
        {...(stage ? { stage } : {})}
        now={now}
        {...(next ? { next } : {})}
        freshlyAdded={entries.length === 0}
      />
    </div>
  );

  if (flat) {
    // Featured renders flat — a band, not a card-in-a-card. The whole region is
    // the open affordance; the disclosure label says "Expand" (it opens in
    // place, never navigates).
    return (
      <button
        type="button"
        onClick={onOpen}
        aria-expanded={open}
        aria-controls={controls}
        aria-label={`Expand ${project.title}`}
        style={vtStyle(vtProject(project.id))}
        className="group w-full rounded-shell text-left transition-opacity focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/55 focus-visible:ring-offset-2 focus-visible:ring-offset-background hover:opacity-95"
      >
        {inner}
        <span className="mt-4 inline-flex items-center gap-1 text-[12px] font-medium text-foreground-secondary transition-colors group-hover:text-foreground">
          Expand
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
      aria-expanded={open}
      aria-controls={controls}
      aria-label={`Expand ${project.title}`}
      style={vtStyle(vtProject(project.id))}
      className="w-full rounded-card border border-border bg-card p-5 text-left transition-colors hover:border-border-hover focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/55 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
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
  open,
  controls,
  onOpen,
}: {
  project: Project;
  open: boolean;
  controls: string;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-expanded={open}
      aria-controls={controls}
      style={vtStyle(vtProject(project.id))}
      className="flex min-h-11 w-full items-center justify-between gap-3 rounded-card px-3 py-2.5 text-left transition-colors hover:bg-muted/40 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/55 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      aria-label={`Expand ${project.title}`}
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
  /**
   * The featured project is owned by the focal RecordCard above this surface,
   * so it is dropped from this section's "Featured" slot (it would otherwise
   * render twice and collide on its shared vt-project name).
   */
  focalProjectId?: string | null;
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
  focalProjectId = null,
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
  const resolvedFeatured = curatedFeatured ?? foregroundAll[0] ?? null;
  // The focal RecordCard above owns the featured slot — when it does, this
  // surface drops its own Featured section so the project never renders twice
  // (and never collides on its shared vt-project name).
  const featured =
    focalProjectId && resolvedFeatured?.id === focalProjectId
      ? null
      : resolvedFeatured;
  const foreground = foregroundAll.filter(
    (p) => p.id !== resolvedFeatured?.id && p.id !== focalProjectId,
  );

  const entriesFor = useCallback(
    (id: string) => log.filter((e) => e.projectId === id),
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
    const panelId = `project-panel-${project.id}`;
    const flashing = Boolean(agentFlash && agentFlash.projectId === project.id);
    const body = open ? (
      <m.div
        key={`${project.id}-detail`}
        id={panelId}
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
        entries={entriesFor(project.id)}
        hasAgentActivity={hasAgentActivityFor(project.id)}
        open={open}
        controls={panelId}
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
        // Only the featured project so far — a dashed "add the next" slot reads
        // as a growing record, not a finished page with an orphan button.
        <AddNextSlot onClick={onNewProject} />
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
                    open={false}
                    controls={`project-panel-${project.id}`}
                    onOpen={() => toggle(project.id)}
                  />
                )}
              </CatchItem>
            ))}
          </CatchList>
        </section>
      ) : null}
    </div>
  );
}
