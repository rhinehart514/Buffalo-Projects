"use client";

import Image from "next/image";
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

import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/Textarea";
import { compilePrivateProjectWork } from "@/composition/privateWork";
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Github,
  PenLine,
  Pencil,
  Terminal,
} from "@/icons";
import { getIdToken } from "@/lib/getIdToken";
import { emitProjectsChanged } from "@/lib/projectEvents";
import type { ProjectWorkEntry, ProjectWorkProject } from "@/queries/yourWork";

// This authored Work surface renders one compiled, Project-scoped read. The
// app layout owns persistent navigation; this component owns Project content.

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

function visibilityLabel(privacy: ProjectWorkProject["privacy"]): string {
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
  href?: string;
}

// Evidence is real: the project's own links + its most recent source-backed
// builds. Never fabricated — an empty project simply shows fewer cards.
function deriveEvidence(
  project: ProjectWorkProject,
  entries: readonly ProjectWorkEntry[],
): EvidenceItem[] {
  const items: EvidenceItem[] = [];
  if (project.projectUrl) {
    items.push({
      id: "live",
      tag: "Live",
      label: "Live site",
      meta: cleanUrl(project.projectUrl),
      href: project.projectUrl,
    });
  }
  if (project.githubRepoUrl) {
    items.push({
      id: "repo",
      tag: "Repo",
      label: "Repository",
      meta: cleanUrl(project.githubRepoUrl),
      href: project.githubRepoUrl,
    });
  }
  const sourced = entries
    .filter(
      (e) =>
        e.source === "github_release" ||
        e.source === "github_commit" ||
        e.evidenceLinks.length > 0,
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
      meta: timeAgo(e.occurredAt),
      ...(e.evidenceLinks[0] ? { href: e.evidenceLinks[0] } : {}),
    });
  }
  return items.slice(0, 4);
}

function RecordBlock({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-foreground-tertiary">
          {label}
        </span>
      </div>
      <div className="text-sm leading-6 text-foreground-secondary">
        {children}
      </div>
    </div>
  );
}

interface ProjectRecordProps {
  projectView: ProjectWorkProject;
  previewHref: string | null;
}

function ProjectRecord({ projectView, previewHref }: ProjectRecordProps) {
  return (
    <>
      <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-4 sm:px-5">
        <h2 className="text-sm font-semibold text-foreground">
          Project record
        </h2>
        {previewHref ? (
          <a
            href={previewHref}
            target="_blank"
            rel="noopener noreferrer"
            className="bp-hover-link text-xs font-medium text-foreground-secondary"
          >
            Preview
          </a>
        ) : (
          <span className="text-xs text-foreground-tertiary">
            {visibilityLabel(projectView.privacy)}
          </span>
        )}
      </div>

      <div className="px-4 pb-6 sm:px-5">
        {projectView.coverImageUrl ? (
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-card ring-1 ring-inset ring-border">
            <Image
              src={projectView.coverImageUrl}
              alt=""
              fill
              sizes="(min-width: 1280px) 304px, 100vw"
              unoptimized
              className="object-cover"
            />
          </div>
        ) : (
          <div className="grid aspect-[16/7] w-full place-items-center rounded-card border border-border bg-muted text-foreground-tertiary">
            <FolderOpen size={24} strokeWidth={1.5} aria-hidden />
          </div>
        )}

        <h3 className="mt-4 text-base font-semibold tracking-tight text-foreground">
          {projectView.title}
        </h3>
        {projectView.description ? (
          <p className="mt-1.5 text-sm leading-6 text-foreground-secondary">
            {projectView.description}
          </p>
        ) : null}

        <div className="mt-5 flex flex-col gap-4">
          {projectView.proofStatements.length > 0 ? (
            <RecordBlock label="What we shipped">
              <ul className="flex flex-col gap-1.5">
                {projectView.proofStatements.map((statement, index) => (
                  <li key={index} className="flex gap-2">
                    <span className="mt-2 size-1 shrink-0 rounded-full bg-success/70" />
                    <span>{statement}</span>
                  </li>
                ))}
              </ul>
            </RecordBlock>
          ) : null}

          {projectView.currentAsk ? (
            <RecordBlock label="Current ask">
              {projectView.currentAsk}
            </RecordBlock>
          ) : null}

          {projectView.metricLabel && projectView.metricValue ? (
            <RecordBlock label="Why it matters">
              <span className="text-base font-semibold text-foreground">
                {projectView.metricValue}
              </span>{" "}
              <span className="text-foreground-tertiary">
                {projectView.metricLabel.toLowerCase()}
              </span>
            </RecordBlock>
          ) : null}
        </div>
      </div>
    </>
  );
}

// ─── main ─────────────────────────────────────────────────────────────

export function ProjectWorkspace({ projectId }: { projectId: string }) {
  const router = useRouter();
  const { viewState, builder, projects, workEntries, fetchData } =
    useAppData(projectId);

  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [editingDetails, setEditingDetails] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [savingDetails, setSavingDetails] = useState(false);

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

  const projectEntries = useMemo(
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

  const compiledWork = useMemo(
    () =>
      builder && project
        ? compilePrivateProjectWork({
            viewerId: builder.uid,
            project,
            projects,
            entries: projectEntries,
          })
        : null,
    [builder, project, projectEntries, projects],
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

  // ── loading / missing (fills the content slot; the shell supplies chrome) ──
  const retrying = viewState === "error" && retryRef.current < 4;
  if (
    viewState === "loading" ||
    retrying ||
    (viewState === "ready" && !project)
  ) {
    return (
      <div
        className="flex h-full min-h-64 flex-col items-center justify-center gap-3 bg-background px-6 font-sans"
        role="status"
        aria-busy="true"
      >
        <Skeleton variant="title" className="h-6 w-48" />
        <span className="text-sm text-foreground-secondary">
          Loading Project…
        </span>
      </div>
    );
  }
  if (!project || !compiledWork?.ok) {
    const errored = viewState === "error";
    return (
      <div
        className="flex h-full min-h-64 flex-col items-center justify-center gap-4 bg-background px-6 text-center font-sans"
        role="alert"
      >
        <p className="text-base text-foreground-secondary">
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
          <ButtonLink
            render={<Link href="/app" />}
            variant="secondary"
            size="sm"
          >
            Back to your work
          </ButtonLink>
        </div>
      </div>
    );
  }

  const { entries, project: projectView, siblings } = compiledWork.view;
  const activeIndex = siblings.findIndex(({ id }) => id === projectId);
  const go = (delta: number) => {
    const next = siblings[activeIndex + delta];
    if (next) {
      router.push(`/app/${next.id}`);
    }
  };
  const isPublic = projectView.privacy === "public";
  const lastUpdated = entries[0]?.occurredAt ?? null;
  const evidence = deriveEvidence(projectView, entries);
  const previewHref =
    isPublic && builder?.handle
      ? `/b/${builder.handle}/${projectView.slug ?? projectView.id}`
      : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-background font-sans text-foreground xl:flex-row xl:overflow-hidden">
      {/* ── Center detail ── */}
      <section className="flex min-w-0 flex-none flex-col overflow-visible xl:flex-1 xl:overflow-y-auto">
        {/* breadcrumb bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-background px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-1.5 text-xs text-foreground-tertiary">
            <Link href="/app" className="bp-hover-link shrink-0">
              Your work
            </Link>
            <span aria-hidden>/</span>
            <span className="min-w-0 truncate font-medium text-foreground-secondary">
              {projectView.title}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 text-foreground-tertiary">
            <Button
              type="button"
              variant="ghost"
              size="content"
              onClick={() => go(-1)}
              disabled={activeIndex <= 0}
              aria-label="Previous project"
              className="bp-hover-control focus-blue grid size-8 place-items-center rounded-control text-foreground-secondary hover:bg-muted hover:text-foreground disabled:opacity-50 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
            >
              <ChevronLeft size={15} />
            </Button>
            <span className="text-xs tabular-nums">
              {activeIndex + 1} / {siblings.length}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="content"
              onClick={() => go(1)}
              disabled={activeIndex >= siblings.length - 1}
              aria-label="Next project"
              className="bp-hover-control focus-blue grid size-8 place-items-center rounded-control text-foreground-secondary hover:bg-muted hover:text-foreground disabled:opacity-50 pointer-coarse:min-h-11 pointer-coarse:min-w-11"
            >
              <ChevronRight size={15} />
            </Button>
          </div>
        </div>

        <div className="w-full max-w-3xl px-4 py-6 sm:px-7 sm:py-8">
          {/* title row */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-2">
              <h1 className="min-w-0 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                {projectView.title}
              </h1>
              {projectView.canEdit ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="content"
                  aria-label="Edit project"
                  aria-expanded={editingDetails}
                  onClick={() => setEditingDetails(true)}
                  className="bp-hover-control focus-blue grid size-8 place-items-center rounded-control text-foreground-tertiary hover:bg-muted hover:text-foreground pointer-coarse:min-h-11 pointer-coarse:min-w-11"
                >
                  <Pencil size={14} strokeWidth={1.8} />
                </Button>
              ) : null}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {lastUpdated ? (
                <span className="text-xs text-foreground-tertiary">
                  Saved {timeAgo(lastUpdated)}
                </span>
              ) : null}
              {projectView.canEdit ? (
                <Button
                  type="button"
                  size="sm"
                  variant={isPublic ? "secondary" : "primary"}
                  disabled={publishing}
                  status={publishing ? "pending" : undefined}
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
              ) : null}
            </div>
          </div>

          {editingDetails ? (
            <section
              aria-label="Edit Project details"
              className="mt-5 rounded-card border border-border bg-surface-elevated/60 p-4"
            >
              <div className="grid gap-4">
                <div className="grid gap-1.5">
                  <label
                    htmlFor="project-title"
                    className="text-xs font-medium text-foreground-secondary"
                  >
                    Project name
                  </label>
                  <Input
                    id="project-title"
                    value={draftTitle}
                    onChange={(event) => setDraftTitle(event.target.value)}
                    maxLength={120}
                    className="h-10 px-3 text-sm"
                  />
                </div>
                <div className="grid gap-1.5">
                  <label
                    htmlFor="project-description"
                    className="text-xs font-medium text-foreground-secondary"
                  >
                    Description
                  </label>
                  <Textarea
                    id="project-description"
                    value={draftDescription}
                    onChange={(event) =>
                      setDraftDescription(event.target.value)
                    }
                    maxLength={2000}
                    rows={4}
                    placeholder="What it does, what changed because of it."
                    className="min-h-24 resize-y px-3 py-2 text-sm leading-6"
                  />
                </div>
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
                  status={savingDetails ? "pending" : undefined}
                  onClick={() => void handleSaveDetails()}
                >
                  {savingDetails ? "Saving…" : "Save Project"}
                </Button>
              </div>
            </section>
          ) : null}

          {projectView.canEdit ? (
            <div className="mt-5 rounded-card border border-border bg-surface-elevated/60 p-3 transition-colors focus-within:border-border-hover">
              <Textarea
                aria-label="Add to record"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                    void handleAdd();
                  }
                }}
                rows={2}
                placeholder="Describe what changed or add a source link…"
                className="w-full border-transparent bg-transparent px-1 text-sm leading-6 shadow-none placeholder:text-foreground-tertiary focus:border-transparent focus:ring-0"
              />
              <div className="mt-2 flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  disabled={!draft.trim() || adding}
                  status={adding ? "pending" : undefined}
                  onClick={() => void handleAdd()}
                >
                  {adding ? "Adding…" : "Add to record"}
                </Button>
              </div>
            </div>
          ) : (
            <p className="mt-5 rounded-card border border-border bg-surface-elevated/40 px-4 py-3 text-sm leading-6 text-foreground-secondary">
              You can read this Project. A Project Owner or co-owner controls
              changes and publication.
            </p>
          )}

          {/* evidence */}
          {evidence.length > 0 ? (
            <section className="mt-8">
              <h3 className="mb-3 text-sm font-semibold text-foreground">
                Evidence{" "}
                <span className="font-normal text-foreground-tertiary">
                  ({evidence.length})
                </span>
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {evidence.map((item) => {
                  const card = (
                    <span className="flex items-start justify-between gap-2 p-3">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-foreground">
                          {item.label}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-foreground-tertiary">
                          {item.meta}
                        </span>
                      </span>
                      <span className="shrink-0 rounded-badge border border-border px-1.5 py-1 text-xs font-medium uppercase tracking-wide text-foreground-secondary">
                        {item.tag}
                      </span>
                    </span>
                  );
                  return item.href ? (
                    <a
                      key={item.id}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bp-hover-surface overflow-hidden rounded-card border border-border bg-surface-elevated/50"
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
          <section className="mt-8">
            <h3 className="mb-3 text-sm font-semibold text-foreground">
              Recent builds
            </h3>
            {entries.length === 0 ? (
              <p className="rounded-card border border-dashed border-border px-4 py-6 text-center text-sm text-foreground-tertiary">
                Nothing logged yet. Add the first thing you shipped above.
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {entries.slice(0, 8).map((e) => {
                  const actor = describeActor(e.source);
                  return (
                    <li
                      key={e.id}
                      className="group flex items-start gap-3 rounded-card border border-transparent px-2.5 py-3 transition-colors hover:border-border hover:bg-surface-elevated/40"
                    >
                      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-control bg-muted text-foreground-secondary">
                        {actorIcon(actor.kind, 15)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm leading-snug text-foreground">
                          {e.title || e.githubMessage || "Update"}
                        </span>
                        <span className="mt-1 flex items-center gap-1.5 text-xs text-foreground-tertiary">
                          <span className="font-medium text-foreground-secondary">
                            {actor.label}
                          </span>
                          <span aria-hidden>·</span>
                          <span>{timeAgo(e.occurredAt)}</span>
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
      <aside className="flex w-full shrink-0 flex-col border-t border-border bg-surface xl:w-[var(--bp-inspector-width)] xl:overflow-y-auto xl:border-l xl:border-t-0">
        <ProjectRecord projectView={projectView} previewHref={previewHref} />
      </aside>
    </div>
  );
}
