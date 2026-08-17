"use client";

/**
 * ProjectDetailPanel — the expanded, in-place tending view of a single project.
 *
 * Per REDESIGN-VISUAL "Expanded project detail": ONE continuous panel, dividers
 * NOT nested cards (no cards-in-cards). It carries, top to bottom:
 *   - title + description (inline-edit)
 *   - chosen framing (applicationAssets, when present — a quiet utility line)
 *   - evidence links (evidenceBindings + repo/live URLs, Mono)
 *   - per-project work-log (actor + source; agent entries carry a Bot glyph)
 *   - witnessed work (vouches — only if present)
 *   - a BETA MatchCard placeholder (renders NOTHING until the Phase-3 matcher
 *     produces a real qualifying match)
 *   - visibility control
 *
 * `applicationAssets` ("use elsewhere") live here as a quiet utility, never the
 * headline — inward synthesis is the wedge.
 *
 * The agent-presence WIRING is Phase 2; the card structure is left ready (the
 * Bot glyph + actor line on agent-sourced entries) so presence drops in later.
 */

import {
  Bot,
  ChevronUp,
  ExternalLink,
  Github,
  Lock,
  PenLine,
  Save,
  Terminal,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import type { LogEntry, LogActorKind } from "../lib/workLog";
import { isProjectLive } from "../projects/projects-proof-triage";

import { CatchItem, CatchList, TrustMarker } from "@/components/motion";
import { Button } from "@/components/ui/Button";
import { Surface } from "@/components/ui/Surface";
import { Textarea } from "@/components/ui/Textarea";
import { getIdToken } from "@/lib/getIdToken";
import type { Project, Vouch } from "@/types/domain";

function formatDate(date: Date | string | undefined | null): string {
  if (!date) {
    return "";
  }
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function actorIcon(kind: LogActorKind) {
  switch (kind) {
    case "github":
      return <Github size={12} strokeWidth={1.6} />;
    case "agent":
      return <Bot size={12} strokeWidth={1.6} className="text-primary" />;
    case "cli":
      return <Terminal size={12} strokeWidth={1.6} />;
    default:
      return <PenLine size={12} strokeWidth={1.6} />;
  }
}

// ─── Section header inside the continuous panel ──────────────────────
function PanelSection({
  label,
  action,
  children,
}: {
  label: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-border pt-5">
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <p className="eyebrow-strong">{label}</p>
        {action}
      </div>
      {children}
    </section>
  );
}

// Evidence link, dotted-chip / Mono, matching the project page idiom.
function EvidenceLink({ href, label }: { href: string; label: string }) {
  const display = href.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  return (
    <a
      href={href.startsWith("http") ? href : `https://${href}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-card border border-border px-2.5 py-1.5 font-mono text-[12px] text-foreground-secondary transition-colors hover:border-border-hover hover:text-foreground"
    >
      <span className="size-1.5 rounded-full bg-primary" aria-hidden />
      <span className="font-semibold text-foreground">{label}</span>
      <span className="max-w-[200px] truncate text-foreground/40">
        {display}
      </span>
    </a>
  );
}

interface Props {
  project: Project;
  vouches: Vouch[];
  entries: LogEntry[];
  builderHandle: string | null;
  /** Featured tier opens flat; others open inside a hairline Surface. */
  flat?: boolean;
  onClose: () => void;
  onChanged: () => void;
}

export function ProjectDetailPanel({
  project,
  vouches,
  entries,
  builderHandle,
  flat = false,
  onClose,
  onChanged,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(project.title);
  const [draftDescription, setDraftDescription] = useState(
    project.description ?? "",
  );
  const [saving, setSaving] = useState(false);
  const [updatingVisibility, setUpdatingVisibility] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [updateTitle, setUpdateTitle] = useState("");
  const [loggingUpdate, setLoggingUpdate] = useState(false);

  const live = project.projectUrlStatus === "live" || isProjectLive(project);
  const isPublic = project.privacy === "public";

  const sortedEntries = [...entries].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );

  // Evidence: bound repo + custom URLs + the project's own repo/live URLs.
  const evidence: Array<{ label: string; href: string }> = [];
  if (project.projectUrl) {
    evidence.push({ label: "Live", href: project.projectUrl });
  }
  if (project.githubRepoUrl) {
    evidence.push({ label: "Repo", href: project.githubRepoUrl });
  }
  if (project.evidenceBindings?.githubRepo) {
    evidence.push({
      label: "Repo",
      href: `https://github.com/${project.evidenceBindings.githubRepo}`,
    });
  }
  for (const url of project.evidenceBindings?.customUrls ?? []) {
    evidence.push({ label: "Link", href: url });
  }

  // The chosen framing — a quiet "use elsewhere" utility, never the headline.
  const framing =
    project.applicationAssets?.resumeBullet ??
    project.applicationAssets?.internshipParagraph ??
    project.applicationAssets?.grantSummary ??
    null;

  const handleSaveDetails = async () => {
    const title = draftTitle.trim();
    if (!title) {
      toast.error("Title required");
      return;
    }
    setSaving(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      const res = await fetch(`/api/builder/projects/${project.id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title,
          description: draftDescription.trim(),
        }),
      });
      if (!res.ok) {
        toast.error("Could not save");
        return;
      }
      toast.success("Saved");
      setEditing(false);
      onChanged();
    } catch {
      toast.error("Could not save");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVisibility = async () => {
    if (updatingVisibility) {
      return;
    }
    const next = isPublic ? "private" : "public";
    setUpdatingVisibility(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      const res = await fetch(`/api/builder/projects/${project.id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ privacy: next }),
      });
      if (!res.ok) {
        toast.error("Could not update visibility");
        return;
      }
      toast.success(
        next === "public" ? "Project is public" : "Project is private",
      );
      onChanged();
    } catch {
      toast.error("Could not update visibility");
    } finally {
      setUpdatingVisibility(false);
    }
  };

  const handleAddUpdate = async () => {
    const title = updateTitle.trim();
    if (!title || loggingUpdate) {
      return;
    }
    setLoggingUpdate(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      const res = await fetch("/api/builder/work-entries", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title,
          projectId: project.id,
          visibility: isPublic ? "public" : "private",
        }),
      });
      if (!res.ok) {
        toast.error("Could not log update");
        return;
      }
      setUpdateTitle("");
      setComposerOpen(false);
      toast.success("Update logged");
      onChanged();
    } catch {
      toast.error("Could not log update");
    } finally {
      setLoggingUpdate(false);
    }
  };

  const body = (
    <div className="flex flex-col gap-5">
      {/* Header — title + description (inline-edit), collapse control. */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {editing ? (
            <div className="flex flex-col gap-3">
              <Textarea
                label="Title"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                maxLength={120}
                rows={1}
              />
              <Textarea
                label="Description"
                value={draftDescription}
                onChange={(e) => setDraftDescription(e.target.value)}
                placeholder="What it does, what changed because of it."
                maxLength={2000}
                rows={3}
              />
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setDraftTitle(project.title);
                    setDraftDescription(project.description ?? "");
                    setEditing(false);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  leftIcon={<Save size={13} />}
                  disabled={!draftTitle.trim() || saving}
                  onClick={() => void handleSaveDetails()}
                >
                  {saving ? "Saving" : "Save"}
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2">
                {live ? (
                  <span
                    className="size-1.5 shrink-0 rounded-full bg-primary"
                    aria-hidden
                  />
                ) : null}
                <h2 className="text-[20px] font-semibold leading-tight text-foreground">
                  {project.title}
                </h2>
              </div>
              <p className="mt-1 flex items-center gap-2 text-[12px] text-foreground-secondary">
                {live ? (
                  <span className="font-medium uppercase tracking-[0.12em] text-primary">
                    Live
                  </span>
                ) : null}
                <span>{isPublic ? "Public" : "Private"}</span>
              </p>
              {project.description ? (
                <p className="mt-3 text-[13px] leading-6 text-foreground-secondary">
                  {project.description}
                </p>
              ) : null}
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
              >
                <PenLine size={12} strokeWidth={1.7} aria-hidden />
                Edit title & description
              </button>
            </>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onClose}
          aria-label="Collapse project"
          className="shrink-0"
        >
          <ChevronUp size={16} strokeWidth={1.7} />
        </Button>
      </div>

      {/* Chosen framing — quiet "use elsewhere" utility, never the headline. */}
      {framing ? (
        <PanelSection label="Use elsewhere">
          <p className="text-[13px] leading-6 text-foreground-secondary">
            {framing}
          </p>
        </PanelSection>
      ) : null}

      {/* Evidence — Mono links. */}
      {evidence.length > 0 ? (
        <PanelSection label="Evidence">
          <div className="flex flex-wrap gap-2">
            {evidence.map((item, i) => (
              <EvidenceLink key={`${item.href}-${i}`} {...item} />
            ))}
          </div>
        </PanelSection>
      ) : null}

      {/* Per-project work-log — actor + source; agent entries carry a Bot glyph.
          (Ambient-presence wiring is Phase 2; the row structure is ready.) */}
      <PanelSection
        label="Work log"
        action={
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<PenLine size={13} />}
            onClick={() => setComposerOpen((v) => !v)}
            aria-expanded={composerOpen}
          >
            Add an update
          </Button>
        }
      >
        {/* In-place "Add an update" composer — tending never requires leaving. */}
        {composerOpen ? (
          <div className="mb-3 flex flex-col gap-2 rounded-card border border-border bg-background/40 p-3">
            <Textarea
              label="What changed"
              value={updateTitle}
              onChange={(e) => setUpdateTitle(e.target.value)}
              placeholder="Shipped the alerts feed into the map"
              maxLength={200}
              rows={2}
            />
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setUpdateTitle("");
                  setComposerOpen(false);
                }}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                leftIcon={<Save size={13} />}
                disabled={!updateTitle.trim() || loggingUpdate}
                onClick={() => void handleAddUpdate()}
              >
                {loggingUpdate ? "Logging" : "Log update"}
              </Button>
            </div>
          </div>
        ) : null}
        {sortedEntries.length === 0 ? (
          <p className="text-[12px] text-foreground-secondary">
            {composerOpen
              ? "No updates yet — log the first one above."
              : "Nothing logged to this project yet. Add the first update to start its record."}
          </p>
        ) : (
          // CATCH — when work enters the record it lands and SETTLES with weight
          // (spring, no bounce); the leading provenance glyph goes blue → neutral
          // as it settles (TrustMarker), the "confirmed, now at rest" beat.
          // CatchList's initial={false} means only newly-ARRIVED entries (e.g. a
          // live agent write that just refetched in) perform the gesture — the
          // already-present rows don't replay on open. Reduced motion → fade only.
          <CatchList
            as="ul"
            className="flex flex-col divide-y divide-border/50"
          >
            {sortedEntries.slice(0, 8).map((entry) => (
              <CatchItem
                as="li"
                key={entry.id}
                className="flex items-start gap-3 py-2.5"
              >
                <TrustMarker className="mt-0.5 size-5 items-center justify-center rounded-full bg-muted text-foreground-secondary">
                  {actorIcon(entry.actor.kind)}
                </TrustMarker>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] leading-5 text-foreground">
                    {entry.title}
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-foreground-tertiary">
                    <span>{formatDate(entry.date)}</span>
                    <span className="opacity-70">{entry.actor.label}</span>
                  </span>
                </span>
              </CatchItem>
            ))}
          </CatchList>
        )}
      </PanelSection>

      {/* Witnessed work — vouches, only if present. No filler when empty. */}
      {vouches.length > 0 ? (
        <PanelSection label="Witnessed">
          <ul className="flex flex-col gap-3">
            {vouches.map((v) => (
              <li key={v.id} className="text-[13px] leading-6">
                {v.text ? (
                  <p className="text-foreground">&ldquo;{v.text}&rdquo;</p>
                ) : null}
                <p className="mt-1 text-[12px] font-medium text-foreground-secondary">
                  {v.authorName}
                  {v.authorRole ? (
                    <span className="font-normal text-foreground-tertiary">
                      {" "}
                      / {v.authorRole}
                    </span>
                  ) : null}
                </p>
              </li>
            ))}
          </ul>
        </PanelSection>
      ) : null}

      {/* BETA MatchCard placeholder — renders NOTHING until the Phase-3 matcher
          produces a real qualifying match. No fabricated opportunities. */}

      {/* Visibility control + public link. */}
      <PanelSection label="Visibility">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={
              isPublic ? <ExternalLink size={13} /> : <Lock size={13} />
            }
            disabled={updatingVisibility}
            onClick={() => void handleToggleVisibility()}
          >
            {updatingVisibility
              ? "Saving"
              : isPublic
                ? "Public"
                : "Make public"}
          </Button>
          {isPublic && builderHandle ? (
            <Button
              asChild
              variant="ghost"
              size="sm"
              rightIcon={<ExternalLink size={13} />}
            >
              <a
                href={`/b/${builderHandle}/${project.slug ?? project.id}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                View live
              </a>
            </Button>
          ) : null}
        </div>
      </PanelSection>
    </div>
  );

  if (flat) {
    return body;
  }

  return (
    <Surface variant="raised" radius="lg" padding="lg" className="bg-card">
      {body}
    </Surface>
  );
}
