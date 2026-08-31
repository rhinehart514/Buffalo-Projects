"use client";

import {
  Bot,
  ChevronLeft,
  ChevronRight,
  FileText,
  Github,
  ImagePlus,
  Link2,
  PenLine,
  Pencil,
  Sparkles,
  Terminal,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { useAppData } from "../hooks/useAppData";
import { describeActor, type LogActorKind } from "../lib/workLog";

import { PixelDuskCover } from "./PixelDuskCover";

import { Button } from "@/components/ui/Button";
import { getIdToken } from "@/lib/getIdToken";
import { emitProjectsChanged } from "@/lib/projectEvents";
import type { Project, WorkEntry } from "@/types/domain";

// This screen is the CONTENT of the interior workspace — the center detail +
// the project record. The persistent chrome (icon rail, project list, dusk
// theme, ambient wash) lives in WorkspaceShell (app/layout.tsx), so the page
// only renders what's specific to one project.

// ─── helpers ──────────────────────────────────────────────────────────

function timeAgo(date: Date | string | undefined | null): string {
  if (!date) {
    return "";
  }
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60) {
    return "just now";
  }
  if (s < 3600) {
    return `${Math.floor(s / 60)}m ago`;
  }
  if (s < 86400) {
    return `${Math.floor(s / 3600)}h ago`;
  }
  if (s < 604800) {
    return `${Math.floor(s / 86400)}d ago`;
  }
  return `${Math.floor(s / 604800)}w ago`;
}

function cleanUrl(href: string): string {
  return href.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
}

function visibilityLabel(privacy: Project["privacy"]): string {
  switch (privacy) {
    case "public":
      return "Public";
    case "link":
      return "Link-only";
    case "encrypted":
      return "Encrypted";
    default:
      return "Private";
  }
}

function actorIcon(kind: LogActorKind, size = 14) {
  switch (kind) {
    case "github":
      return <Github size={size} strokeWidth={1.7} />;
    case "agent":
      return <Bot size={size} strokeWidth={1.7} />;
    case "cli":
      return <Terminal size={size} strokeWidth={1.7} />;
    default:
      return <PenLine size={size} strokeWidth={1.7} />;
  }
}

interface EvidenceItem {
  id: string;
  tag: string;
  label: string;
  meta: string;
  seed: string;
  href?: string;
}

// Evidence is real: the project's own links + its most recent source-backed
// builds. Never fabricated — an empty project simply shows fewer cards.
function deriveEvidence(
  project: Project,
  entries: WorkEntry[],
): EvidenceItem[] {
  const items: EvidenceItem[] = [];
  if (project.projectUrl) {
    items.push({
      id: "live",
      tag: "Live",
      label: "Live site",
      meta: cleanUrl(project.projectUrl),
      seed: `${project.id}-live`,
      href: project.projectUrl,
    });
  }
  if (project.githubRepoUrl) {
    items.push({
      id: "repo",
      tag: "Repo",
      label: "Repository",
      meta: cleanUrl(project.githubRepoUrl),
      seed: `${project.id}-repo`,
      href: project.githubRepoUrl,
    });
  }
  const sourced = entries
    .filter(
      (e) =>
        e.source === "github_release" ||
        e.source === "github_commit" ||
        Boolean(e.evidenceLinks?.length),
    )
    .slice(0, 4 - items.length);
  for (const e of sourced) {
    const isRelease = e.source === "github_release";
    items.push({
      id: e.id,
      tag: isRelease
        ? "Release"
        : e.source === "github_commit"
          ? "Commit"
          : "Link",
      label: e.title || "Build",
      meta: timeAgo(e.occurredAt ?? e.createdAt),
      seed: `${project.id}-${e.id}`,
      ...(e.evidenceLinks?.[0] ? { href: e.evidenceLinks[0] } : {}),
    });
  }
  return items.slice(0, 4);
}

function RecordBlock({
  label,
  children,
  coming,
}: {
  label: string;
  children: ReactNode;
  coming?: boolean;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-foreground-tertiary">
          {label}
        </span>
        {coming ? (
          <span className="rounded-badge border border-border px-1.5 py-0.5 text-[8.5px] font-medium uppercase tracking-[0.12em] text-foreground-tertiary">
            Soon
          </span>
        ) : null}
      </div>
      <div className="text-[12.5px] leading-[1.55] text-foreground-secondary">
        {children}
      </div>
    </div>
  );
}

// ─── main ─────────────────────────────────────────────────────────────

export function ProjectWorkspace({ projectId }: { projectId: string }) {
  const router = useRouter();
  const { viewState, builder, projects, workEntries, fetchData } =
    useAppData(projectId);

  const composerRef = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [editingDetails, setEditingDetails] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [savingDetails, setSavingDetails] = useState(false);

  // The rail's "Add to record" (in WorkspaceShell) focuses this composer via a
  // window event — decoupled, since the rail can't reach the page's ref.
  useEffect(() => {
    const focus = () => composerRef.current?.focus();
    window.addEventListener("bp:focus-composer", focus);
    return () => window.removeEventListener("bp:focus-composer", focus);
  }, []);

  // useAppData loads the three workspace reads behind a 20s abort. On a cold dev
  // server (or a transient hiccup) that can trip into "error" once; retry a few
  // times before surfacing a dead end, so a momentary slow fetch doesn't strand
  // the page on a misleading "not found".
  const retryRef = useRef(0);
  useEffect(() => {
    if (viewState !== "error" || retryRef.current >= 4) {
      return undefined;
    }
    retryRef.current += 1;
    const t = setTimeout(() => void fetchData(), 700);
    return () => clearTimeout(t);
  }, [viewState, fetchData]);

  const project = useMemo(
    () => projects.find((p) => p.id === projectId) ?? null,
    [projects, projectId],
  );

  useEffect(() => {
    if (!project || editingDetails) {
      return;
    }
    setDraftTitle(project.title);
    setDraftDescription(project.description ?? "");
  }, [editingDetails, project]);

  const entries = useMemo(
    () =>
      workEntries
        .filter((e) => e.projectId === projectId)
        .sort(
          (a, b) =>
            new Date(b.occurredAt ?? b.createdAt).getTime() -
            new Date(a.occurredAt ?? a.createdAt).getTime(),
        ),
    [workEntries, projectId],
  );

  const handleSaveDetails = useCallback(async () => {
    const title = draftTitle.trim();
    if (!project || !title || savingDetails) {
      return;
    }
    setSavingDetails(true);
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
        toast.error("Could not save Project");
        return;
      }
      toast.success("Project saved");
      setEditingDetails(false);
      emitProjectsChanged();
      void fetchData();
    } catch {
      toast.error("Could not save Project");
    } finally {
      setSavingDetails(false);
    }
  }, [draftDescription, draftTitle, fetchData, project, savingDetails]);

  const handleAdd = useCallback(async () => {
    const text = draft.trim();
    if (!text || adding) {
      return;
    }
    setAdding(true);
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
        body: JSON.stringify({ projectId, source: "manual", title: text }),
      });
      if (!res.ok) {
        toast.error("Could not add to record");
        return;
      }
      setDraft("");
      void fetchData();
    } catch {
      toast.error("Could not add to record");
    } finally {
      setAdding(false);
    }
  }, [draft, adding, projectId, fetchData]);

  const handlePublish = useCallback(async () => {
    if (!project || publishing) {
      return;
    }
    const next = project.privacy === "public" ? "private" : "public";
    setPublishing(true);
    try {
      const token = await getIdToken();
      if (!token) {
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
      toast.success(next === "public" ? "Project published" : "Made private");
      emitProjectsChanged();
      void fetchData();
    } catch {
      toast.error("Could not update visibility");
    } finally {
      setPublishing(false);
    }
  }, [project, publishing, fetchData]);

  const orderedProjects = useMemo(
    () => [...projects].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [projects],
  );
  const activeIndex = orderedProjects.findIndex((p) => p.id === projectId);
  const go = (delta: number) => {
    const next = orderedProjects[activeIndex + delta];
    if (next) {
      router.push(`/app/${next.id}`);
    }
  };

  // ── loading / missing (fills the content slot; the shell supplies chrome) ──
  const retrying = viewState === "error" && retryRef.current < 4;
  if (
    viewState === "loading" ||
    retrying ||
    (viewState === "ready" && !project)
  ) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="size-2 rounded-full bg-foreground-secondary" />
      </div>
    );
  }
  if (!project) {
    const errored = viewState === "error";
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4">
        <p className="text-[15px] text-foreground-secondary">
          {errored ? "Couldn’t load this project" : "Project not found"}
        </p>
        <div className="flex gap-2">
          {errored ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                retryRef.current = 0;
                void fetchData();
              }}
            >
              Retry
            </Button>
          ) : null}
          <Button asChild variant="secondary" size="sm">
            <Link href="/app">Back to your work</Link>
          </Button>
        </div>
      </div>
    );
  }

  const isPublic = project.privacy === "public";
  const lastUpdated = entries[0]?.occurredAt ?? entries[0]?.createdAt ?? null;
  const evidence = deriveEvidence(project, entries);
  const previewHref =
    isPublic && builder?.handle
      ? `/b/${builder.handle}/${project.slug ?? project.id}`
      : null;
  const shipped = project.proofStatements?.filter(Boolean) ?? [];

  const composerActions: Array<{ icon: LucideIcon; label: string }> = [
    { icon: Link2, label: "Link" },
    { icon: FileText, label: "File" },
    { icon: ImagePlus, label: "Screenshot" },
    { icon: PenLine, label: "Describe" },
  ];

  return (
    <div className="flex min-h-0 flex-1">
      {/* ── Center detail ── */}
      <section className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        {/* breadcrumb bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-background px-6 py-2.5">
          <div className="flex items-center gap-1.5 text-[12px] text-foreground-tertiary">
            <Link href="/app" className="hover:text-foreground-secondary">
              Projects
            </Link>
            <span aria-hidden>/</span>
            <span className="font-medium text-foreground-secondary">
              {project.title}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-foreground-tertiary">
            <button
              type="button"
              onClick={() => go(-1)}
              disabled={activeIndex <= 0}
              aria-label="Previous project"
              className="grid size-6 place-items-center rounded-control transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
            >
              <ChevronLeft size={15} />
            </button>
            <span className="text-[11px] tabular-nums">
              {activeIndex + 1} / {orderedProjects.length}
            </span>
            <button
              type="button"
              onClick={() => go(1)}
              disabled={activeIndex >= orderedProjects.length - 1}
              aria-label="Next project"
              className="grid size-6 place-items-center rounded-control transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>

        <div className="w-full max-w-[720px] px-7 py-6">
          {/* title row */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2">
              <h1 className="text-[25px] font-semibold tracking-tight text-foreground">
                {project.title}
              </h1>
              <button
                type="button"
                aria-label="Edit project"
                aria-expanded={editingDetails}
                onClick={() => setEditingDetails(true)}
                className="grid size-7 place-items-center rounded-control text-foreground-tertiary transition-colors hover:bg-muted hover:text-foreground"
              >
                <Pencil size={14} strokeWidth={1.8} />
              </button>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              {lastUpdated ? (
                <span className="text-[11.5px] text-foreground-tertiary">
                  Saved {timeAgo(lastUpdated)}
                </span>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant={isPublic ? "secondary" : "primary"}
                disabled={publishing}
                onClick={() => void handlePublish()}
              >
                {isPublic
                  ? publishing
                    ? "Updating…"
                    : "Published"
                  : publishing
                    ? "Publishing…"
                    : "Publish"}
              </Button>
            </div>
          </div>

          {editingDetails ? (
            <section
              aria-label="Edit Project details"
              className="mt-5 rounded-card border border-border bg-surface-elevated/60 p-4"
            >
              <div className="grid gap-4">
                <label className="grid gap-1.5 text-[12px] font-medium text-foreground-secondary">
                  Project name
                  <input
                    value={draftTitle}
                    onChange={(event) => setDraftTitle(event.target.value)}
                    maxLength={120}
                    className="min-h-10 rounded-input border border-border bg-background px-3 text-[14px] text-foreground outline-none transition-colors focus:border-border-hover"
                  />
                </label>
                <label className="grid gap-1.5 text-[12px] font-medium text-foreground-secondary">
                  Description
                  <textarea
                    value={draftDescription}
                    onChange={(event) =>
                      setDraftDescription(event.target.value)
                    }
                    maxLength={2000}
                    rows={4}
                    placeholder="What it does, what changed because of it."
                    className="resize-y rounded-input border border-border bg-background px-3 py-2 text-[13.5px] leading-6 text-foreground outline-none transition-colors focus:border-border-hover"
                  />
                </label>
              </div>
              <div className="mt-4 flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setDraftTitle(project.title);
                    setDraftDescription(project.description ?? "");
                    setEditingDetails(false);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={!draftTitle.trim() || savingDetails}
                  onClick={() => void handleSaveDetails()}
                >
                  {savingDetails ? "Saving…" : "Save Project"}
                </Button>
              </div>
            </section>
          ) : null}

          {/* composer */}
          <div className="mt-5 rounded-card border border-border bg-surface-elevated/60 p-3 transition-colors focus-within:border-border-hover">
            <textarea
              ref={composerRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  void handleAdd();
                }
              }}
              rows={2}
              placeholder="Add a link, file, screenshot, or describe what you shipped…"
              className="w-full resize-none bg-transparent px-1 text-[13.5px] leading-relaxed text-foreground outline-none placeholder:text-foreground-tertiary"
            />
            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {composerActions.map(({ icon: Icon, label }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => composerRef.current?.focus()}
                    className="flex items-center gap-1.5 rounded-control px-2 py-1.5 text-[12px] font-medium text-foreground-secondary transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <Icon size={14} strokeWidth={1.8} />
                    <span className="hidden sm:inline">{label}</span>
                  </button>
                ))}
              </div>
              <Button
                type="button"
                size="sm"
                disabled={!draft.trim() || adding}
                onClick={() => void handleAdd()}
              >
                {adding ? "Adding…" : "Add to record"}
              </Button>
            </div>
          </div>

          {/* evidence */}
          {evidence.length > 0 ? (
            <section className="mt-7">
              <h3 className="mb-3 text-[13px] font-semibold text-foreground">
                Evidence{" "}
                <span className="font-normal text-foreground-tertiary">
                  ({evidence.length})
                </span>
              </h3>
              <div className="grid grid-cols-2 gap-3">
                {evidence.map((item) => {
                  const card = (
                    <>
                      <span className="block h-[88px] w-full overflow-hidden">
                        <PixelDuskCover seed={item.seed} resolution={96} />
                      </span>
                      <span className="flex items-start justify-between gap-2 p-2.5">
                        <span className="min-w-0">
                          <span className="block truncate text-[12.5px] font-medium text-foreground">
                            {item.label}
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] text-foreground-tertiary">
                            {item.meta}
                          </span>
                        </span>
                        <span className="shrink-0 rounded-badge border border-border px-1.5 py-0.5 text-[9.5px] font-medium uppercase tracking-wide text-foreground-secondary">
                          {item.tag}
                        </span>
                      </span>
                    </>
                  );
                  return item.href ? (
                    <a
                      key={item.id}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="overflow-hidden rounded-card border border-border bg-surface-elevated/50 transition-colors hover:border-border-hover"
                    >
                      {card}
                    </a>
                  ) : (
                    <div
                      key={item.id}
                      className="overflow-hidden rounded-card border border-border bg-surface-elevated/50"
                    >
                      {card}
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* recent builds */}
          <section className="mt-7">
            <h3 className="mb-3 text-[13px] font-semibold text-foreground">
              Recent builds
            </h3>
            {entries.length === 0 ? (
              <p className="rounded-card border border-dashed border-border px-4 py-6 text-center text-[12.5px] text-foreground-tertiary">
                Nothing logged yet. Add the first thing you shipped above.
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {entries.slice(0, 8).map((e) => {
                  const actor = describeActor(e.source);
                  return (
                    <li
                      key={e.id}
                      className="group flex items-start gap-3 rounded-card border border-transparent px-2.5 py-2.5 transition-colors hover:border-border hover:bg-surface-elevated/40"
                    >
                      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-control bg-muted text-foreground-secondary">
                        {actorIcon(actor.kind, 15)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] leading-snug text-foreground">
                          {e.title || e.githubData?.message || "Update"}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-foreground-tertiary">
                          <span className="font-medium text-foreground-secondary">
                            {actor.label}
                          </span>
                          <span aria-hidden>·</span>
                          <span>{timeAgo(e.occurredAt ?? e.createdAt)}</span>
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </section>

      {/* ── Project record (right rail) ── */}
      <aside className="hidden w-[326px] shrink-0 flex-col overflow-y-auto border-l border-border bg-surface xl:flex">
        <div className="flex items-center justify-between px-5 pb-3 pt-4">
          <h2 className="text-[13px] font-semibold text-foreground">
            Project record
          </h2>
          {previewHref ? (
            <a
              href={previewHref}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11.5px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
            >
              Preview
            </a>
          ) : (
            <span className="text-[11.5px] text-foreground-tertiary">
              {visibilityLabel(project.privacy)}
            </span>
          )}
        </div>

        <div className="px-5 pb-6">
          {/* hero */}
          <div className="aspect-[16/10] w-full overflow-hidden rounded-card ring-1 ring-inset ring-border">
            <PixelDuskCover
              seed={project.id}
              src={project.coverImageUrl}
              resolution={132}
            />
          </div>

          <h3 className="mt-3.5 text-[16px] font-semibold tracking-tight text-foreground">
            {project.title}
          </h3>
          {project.description ? (
            <p className="mt-1.5 text-[12.5px] leading-[1.55] text-foreground-secondary">
              {project.description}
            </p>
          ) : null}

          <div className="mt-5 flex flex-col gap-4">
            {shipped.length > 0 ? (
              <RecordBlock label="What we shipped">
                <ul className="flex flex-col gap-1.5">
                  {shipped.map((s, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="mt-1.5 size-1 shrink-0 rounded-full bg-success/70" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </RecordBlock>
            ) : null}

            {project.currentAsk ? (
              <RecordBlock label="What can wait">
                {project.currentAsk}
              </RecordBlock>
            ) : null}

            {project.metricLabel && project.metricValue ? (
              <RecordBlock label="Why it matters">
                <span className="text-[15px] font-semibold text-foreground">
                  {project.metricValue}
                </span>{" "}
                <span className="text-foreground-tertiary">
                  {project.metricLabel.toLowerCase()}
                </span>
              </RecordBlock>
            ) : (
              <RecordBlock label="Why it matters" coming>
                Add a metric in edit and it anchors the record here.
              </RecordBlock>
            )}
          </div>

          {/* share */}
          <div className="mt-5 rounded-card border border-success/20 bg-success/[0.06] p-3.5">
            <div className="flex items-center gap-2">
              <Sparkles size={14} strokeWidth={1.8} className="text-success" />
              <span className="text-[12.5px] font-semibold text-foreground">
                Share when ready
              </span>
            </div>
            <p className="mt-1.5 text-[11.5px] leading-[1.5] text-foreground-secondary">
              Send your record to a mentor, a recruiter, or someone who saw the
              work — your vouches travel with it.
            </p>
            <div className="mt-2.5 flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={isPublic ? "secondary" : "primary"}
                disabled={publishing}
                onClick={() => void handlePublish()}
                className="flex-1"
              >
                {isPublic ? "Published" : "Publish"}
              </Button>
              <Button asChild size="sm" variant="secondary" className="flex-1">
                <Link href="/app/settings">Request vouch</Link>
              </Button>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
