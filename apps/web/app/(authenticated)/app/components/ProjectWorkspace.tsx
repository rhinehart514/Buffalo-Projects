"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Link } from "next-view-transitions";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { useAppData } from "../hooks/useAppData";
import {
  describeActor,
  workVisibilityLabel,
  type LogActorKind,
} from "../lib/workLog";

import styles from "./ProjectWorkspace.module.css";

import { ProjectCohortShare } from "@/cohorts/CohortWorkPanel";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/Textarea";
import { compilePrivateProjectWork } from "@/composition/privateWork";
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  ArrowUpRight,
  Lock,
  MapPin,
  Github,
  PenLine,
  Pencil,
  Terminal,
} from "@/icons";
import { getIdToken } from "@/lib/getIdToken";
import { emitProjectsChanged } from "@/lib/projectEvents";
import { NextStepsSummary } from "@/next-steps/NextSteps";
import { ProjectOrganizations } from "@/projectEngagements/ui/ProjectOrganizations";
import { ProjectGoals } from "@/projectModel/ui/ProjectGoals";
import { useProjectBrief } from "@/projectModel/ui/useProjectBrief";
import { ProjectStatus } from "@/projectStatus/ui/ProjectStatus";
import type { ProjectWorkEntry, ProjectWorkProject } from "@/queries/yourWork";
import { AskForVouch } from "@/vouches/AskForVouch";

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
      return "Anyone";
    case "link":
      return "People with the link";
    case "encrypted":
      return "Only me · encrypted";
    default:
      return "Only me";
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

const projectLinkResponseSchema = z.object({ shareToken: z.string().min(1) });

type ProjectSection =
  | "status"
  | "record"
  | "asks"
  | "goals"
  | "organizations"
  | "vouches";

function projectSection(value: string | null): ProjectSection {
  switch (value) {
    case "record":
    case "asks":
    case "goals":
    case "organizations":
    case "vouches":
      return value;
    case "log":
      return "record";
    default:
      return "status";
  }
}

// ─── main ─────────────────────────────────────────────────────────────

export function ProjectWorkspace({ projectId }: { projectId: string }) {
  const router = useRouter();
  const requestedSection = useSearchParams().get("section");
  const { viewState, builder, projects, workEntries, fetchData } =
    useAppData(projectId);

  const [draft, setDraft] = useState("");
  // null follows the default: private for owners, members-only for collaborators.
  const [draftVisibility, setDraftVisibility] = useState<
    "private" | "project" | null
  >(null);
  const [adding, setAdding] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [editingDetails, setEditingDetails] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [savingDetails, setSavingDetails] = useState(false);
  const [draftAsk, setDraftAsk] = useState("");
  const [draftPrivacy, setDraftPrivacy] =
    useState<ProjectWorkProject["privacy"]>("private");
  const [projectSharePath, setProjectSharePath] = useState<string>();
  useEffect(() => {
    setProjectSharePath(undefined);
  }, [projectId]);
  const [visibleEntries, setVisibleEntries] = useState(8);
  // Goals remain available only to accounts enabled for the Project model;
  // every account keeps the Project Log, asks, and relationship sections.
  const goals = useProjectBrief(projectId);
  const [view, setView] = useState<ProjectSection>(() =>
    projectSection(requestedSection),
  );
  useEffect(() => {
    setView(projectSection(requestedSection));
  }, [requestedSection]);

  // useAppData loads the three workspace reads behind a 20s abort. On a cold dev
  // server (or a transient hiccup) that can trip into "error" once; retry a few
  // times before surfacing a dead end, so a momentary slow fetch doesn't strand
  // the page on a misleading "not found".
  const retryRef = useRef(0);
  useEffect(() => {
    if (viewState === "ready") {
      retryRef.current = 0;
    }
  }, [viewState]);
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
    if (project?.privacy !== "link") {
      setProjectSharePath(undefined);
    }
  }, [project?.privacy]);

  useEffect(() => {
    if (!project || editingDetails) {
      return;
    }
    setDraftTitle(project.title);
    setDraftDescription(project.description ?? "");
    setDraftAsk(project.currentAsk ?? "");
    setDraftPrivacy(project.privacy ?? "private");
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
          currentAsk:
            draftAsk.trim() !== (project.currentAsk ?? "")
              ? draftAsk.trim()
              : undefined,
          privacy:
            draftPrivacy === "link" || draftPrivacy !== project.privacy
              ? draftPrivacy
              : undefined,
        }),
      });
      if (!res.ok) {
        toast.error("Could not save Project");
        return;
      }
      if (draftPrivacy === "link") {
        const parsed = projectLinkResponseSchema.safeParse(
          await res.json().catch(() => undefined),
        );
        if (!parsed.success) {
          toast.error(
            "Project saved, but could not confirm the share link. Save again to retrieve it.",
          );
          emitProjectsChanged();
          void fetchData();
          return;
        }
        const result = parsed.data;
        setProjectSharePath(
          builder?.handle
            ? `/b/${encodeURIComponent(builder.handle)}/${encodeURIComponent(project.slug ?? project.id)}?token=${encodeURIComponent(result.shareToken)}`
            : undefined,
        );
      } else {
        setProjectSharePath(undefined);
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
  }, [
    builder?.handle,
    draftAsk,
    draftPrivacy,
    draftDescription,
    draftTitle,
    fetchData,
    project,
    savingDetails,
  ]);

  const handleAdd = useCallback(async () => {
    const text = draft.trim();
    if (!text || adding) {
      return;
    }
    const visibility =
      draftVisibility ??
      (compiledWork?.ok && !compiledWork.view.project.canEdit
        ? "project"
        : "private");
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
        body: JSON.stringify({
          projectId,
          source: "manual",
          title: text,
          visibility,
        }),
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
  }, [draft, adding, projectId, fetchData, draftVisibility, compiledWork]);

  const handlePublish = useCallback(async () => {
    if (!project || publishing) {
      return;
    }
    const next = project.privacy === "public" ? "private" : "public";
    setPublishing(true);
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
      setProjectSharePath(undefined);
      toast.success(next === "public" ? "Project published" : "Made private");
      emitProjectsChanged();
      void fetchData();
    } catch {
      toast.error("Could not update visibility");
    } finally {
      setPublishing(false);
    }
  }, [project, publishing, fetchData]);

  const copyProjectLink = useCallback(async () => {
    if (!projectSharePath) {
      return;
    }
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}${projectSharePath}`,
      );
      toast.success("Project link copied");
    } catch {
      toast.error("Could not copy. Select the link and copy it.");
    }
  }, [projectSharePath]);

  // ── loading / missing (fills the content slot; the shell supplies chrome) ──
  const retrying = viewState === "error" && retryRef.current < 4;
  if (viewState === "loading" || retrying) {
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

  const workRecord = (
    <div className={styles["columns"]}>
      <div className={styles["main"]}>
        <section aria-labelledby="record-heading">
          <div className={styles["sectionHeading"]}>
            <h2 id="record-heading">Project Log</h2>
            <span>
              {entries.length} {entries.length === 1 ? "update" : "updates"}
            </span>
          </div>
          <div className={styles["composer"]}>
            <label htmlFor="project-update">What changed?</label>
            <Textarea
              id="project-update"
              aria-label="Add to record"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                  event.preventDefault();
                  void handleAdd();
                }
              }}
              rows={3}
              placeholder="A decision, something you tried, or what you need to do next…"
            />
            <div className={styles["composerFooter"]}>
              <span>⌘ / Ctrl + Enter to add</span>
              <NativeSelect
                aria-label="Who can see this update"
                className={styles["composerVisibility"]}
                value={
                  draftVisibility ??
                  (projectView.canEdit ? "private" : "project")
                }
                onChange={(event) =>
                  setDraftVisibility(
                    event.target.value === "project" ? "project" : "private",
                  )
                }
              >
                <option value="private">Only me</option>
                <option value="project">Project members</option>
              </NativeSelect>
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
          {projectView.canEdit ? null : (
            <p className={styles["readOnly"]}>
              You can read this Project. A Project Owner or co-owner controls
              changes and publication.
            </p>
          )}
          {entries.length === 0 ? (
            <div className={styles["emptyRecord"]}>
              <PenLine size={24} strokeWidth={1.5} aria-hidden />
              <p>No updates yet.</p>
              <span>
                Keep decisions and progress here so you can pick up where you
                left off.
              </span>
            </div>
          ) : (
            <ul className={styles["timeline"]}>
              {entries.slice(0, visibleEntries).map((entry) => {
                const actor = describeActor(entry.source);
                return (
                  <li key={entry.id}>
                    <span className={styles["actorIcon"]} aria-hidden>
                      {actorIcon(actor.kind, 18)}
                    </span>
                    <div className={styles["entry"]}>
                      <div className={styles["entryMeta"]}>
                        <span>{actor.label}</span>
                        <span>{timeAgo(entry.occurredAt)}</span>
                        <span>{workVisibilityLabel(entry.visibility)}</span>
                      </div>
                      <p>{entry.title || entry.githubMessage || "Update"}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {entries.length > visibleEntries ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setVisibleEntries((count) => count + 8)}
            >
              Show earlier updates
            </Button>
          ) : null}
        </section>
        {evidence.length > 0 ? (
          <section
            className={styles["materials"]}
            aria-labelledby="materials-heading"
          >
            <div className={styles["sectionHeading"]}>
              <h2 id="materials-heading">Links & materials</h2>
              <span>{evidence.length}</span>
            </div>
            <div className={styles["materialList"]}>
              {evidence.map((item) => {
                const content = (
                  <>
                    <span className={styles["materialTag"]}>{item.tag}</span>
                    <span className={styles["materialContent"]}>
                      <span>{item.label}</span>
                      <span>{item.meta}</span>
                    </span>
                    {item.href ? <ArrowUpRight size={18} aria-hidden /> : null}
                  </>
                );
                return item.href ? (
                  <a
                    key={item.id}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {content}
                  </a>
                ) : (
                  <div key={item.id}>{content}</div>
                );
              })}
            </div>
          </section>
        ) : null}
      </div>

      <aside className={styles["context"]}>
        <NextStepsSummary projectId={projectId} />
        {projectView.proofStatements.length > 0 ? (
          <section className={styles["contextSection"]}>
            <h2>What we shipped</h2>
            <ul className={styles["proof"]}>
              {projectView.proofStatements.map((statement, index) => (
                <li key={index}>{statement}</li>
              ))}
            </ul>
          </section>
        ) : null}
        {projectView.metricLabel && projectView.metricValue ? (
          <section className={styles["metric"]}>
            <strong>{projectView.metricValue}</strong>
            <span>{projectView.metricLabel}</span>
          </section>
        ) : null}
        <section
          className={styles["contextSection"]}
          aria-labelledby="local-help-heading"
        >
          <h2 id="local-help-heading">
            <MapPin size={18} aria-hidden />
            Find local help
          </h2>
          <p>
            Find a place to work, an organization to talk to, or an event to
            attend.
          </p>
          <nav aria-label="Local resources">
            <Link href="/spaces">
              <span>Spaces</span>
              <ArrowUpRight size={16} aria-hidden />
            </Link>
            <Link href="/organizations">
              <span>Organizations</span>
              <ArrowUpRight size={16} aria-hidden />
            </Link>
            <Link href="/events">
              <span>Events</span>
              <ArrowUpRight size={16} aria-hidden />
            </Link>
          </nav>
        </section>
        <section
          className={styles["contextSection"]}
          aria-labelledby="sharing-heading"
        >
          <h2 id="sharing-heading">Project visibility</h2>
          <p>
            {visibilityLabel(projectView.privacy)}. Private work entries stay
            private. Your profile sharing choice also applies.
          </p>
          {projectSharePath && projectView.privacy === "link" ? (
            <div className={styles["shareLink"]}>
              <label htmlFor="project-share-link">Project share link</label>
              <Input
                id="project-share-link"
                readOnly
                value={`${window.location.origin}${projectSharePath}`}
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void copyProjectLink()}
              >
                Copy project link
              </Button>
            </div>
          ) : null}
          <div className={styles["sharingActions"]}>
            {previewHref ? (
              <ButtonLink
                render={
                  <a
                    href={previewHref}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
                variant="secondary"
                size="sm"
              >
                View page
                <ArrowUpRight size={16} aria-hidden />
              </ButtonLink>
            ) : null}
            {projectView.canEdit ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setEditingDetails(true)}
              >
                Change sharing
              </Button>
            ) : null}
            {projectView.canEdit ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={publishing}
                status={publishing ? "pending" : undefined}
                onClick={() => void handlePublish()}
              >
                {publishing
                  ? "Updating…"
                  : isPublic
                    ? "Make private"
                    : "Publish"}
              </Button>
            ) : null}
          </div>
        </section>
      </aside>
    </div>
  );

  return (
    <div className={styles["workspace"]}>
      <div className={styles["breadcrumb"]}>
        <nav aria-label="Breadcrumb">
          <Link href="/app">Your work</Link>
          <span aria-hidden>/</span>
          <span aria-current="page">{projectView.title}</span>
        </nav>
        <div className={styles["projectNavigation"]}>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => go(-1)}
            disabled={activeIndex <= 0}
            aria-label="Previous project"
          >
            <ChevronLeft size={16} aria-hidden />
          </Button>
          <span>
            {activeIndex + 1} / {siblings.length}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => go(1)}
            disabled={activeIndex >= siblings.length - 1}
            aria-label="Next project"
          >
            <ChevronRight size={16} aria-hidden />
          </Button>
        </div>
      </div>

      <div className={styles["content"]}>
        <header className={styles["header"]}>
          <div className={styles["headerMeta"]}>
            <span>
              <Lock size={14} aria-hidden />
              {visibilityLabel(projectView.privacy)}
            </span>
            {lastUpdated ? <span>Updated {timeAgo(lastUpdated)}</span> : null}
          </div>
          <div className={styles["titleRow"]}>
            <h1>{projectView.title}</h1>
            {projectView.canEdit ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                aria-label="Edit project"
                aria-expanded={editingDetails}
                onClick={() => setEditingDetails(true)}
              >
                <Pencil size={16} aria-hidden />
                Edit details
              </Button>
            ) : null}
          </div>
          {projectView.description ? (
            <p className={styles["description"]}>{projectView.description}</p>
          ) : null}
          {projectView.coverImageUrl ? (
            <div className={styles["cover"]}>
              <Image
                src={projectView.coverImageUrl}
                alt=""
                fill
                sizes="(min-width: 1280px) 1000px, 100vw"
                unoptimized
                className="object-cover"
              />
            </div>
          ) : null}
        </header>

        {editingDetails ? (
          <section
            aria-label="Edit Project details"
            className={styles["editor"]}
          >
            <div className={styles["editorHeading"]}>
              <h2>Project details</h2>
              <span>Changes save to this project.</span>
            </div>
            <div className={styles["fields"]}>
              <div>
                <label htmlFor="project-title">Project name</label>
                <Input
                  id="project-title"
                  value={draftTitle}
                  onChange={(event) => setDraftTitle(event.target.value)}
                  maxLength={120}
                />
              </div>
              <div>
                <label htmlFor="project-description">Description</label>
                <Textarea
                  id="project-description"
                  value={draftDescription}
                  onChange={(event) => setDraftDescription(event.target.value)}
                  maxLength={2000}
                  rows={3}
                  placeholder="What are you making, and who is it for?"
                />
              </div>
              <div>
                <label htmlFor="project-audience">
                  Who can see this project?
                </label>
                <NativeSelect
                  id="project-audience"
                  value={draftPrivacy}
                  disabled={savingDetails}
                  onChange={(event) => {
                    const next = event.target.value;
                    if (
                      next === "private" ||
                      next === "link" ||
                      next === "public" ||
                      next === "encrypted"
                    ) {
                      setDraftPrivacy(next);
                    }
                  }}
                >
                  <option value="private">Only me</option>
                  <option value="link">People with the link</option>
                  <option value="public">Anyone</option>
                  {project.privacy === "encrypted" ? (
                    <option value="encrypted">Only me · encrypted</option>
                  ) : null}
                </NativeSelect>
                <p className={styles["fieldHint"]}>
                  Private work entries stay private. Your profile sharing choice
                  also applies.
                </p>
              </div>
              <div>
                <label htmlFor="project-ask">Current ask</label>
                <Textarea
                  id="project-ask"
                  value={draftAsk}
                  onChange={(event) => setDraftAsk(event.target.value)}
                  maxLength={500}
                  rows={2}
                  placeholder="What would help you move this forward?"
                />
                <p className={styles["fieldHint"]}>
                  Included on your project page if you publish it.
                </p>
              </div>
            </div>
            <div className={styles["editorActions"]}>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={savingDetails}
                onClick={() => setEditingDetails(false)}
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

        <Tabs
          value={view === "goals" && !goals.available ? "record" : view}
          onValueChange={(next: string | number | null) => {
            if (
              next === "status" ||
              next === "record" ||
              next === "asks" ||
              next === "goals" ||
              next === "organizations" ||
              next === "vouches"
            ) {
              setView(next);
            }
          }}
        >
          <TabsList
            aria-label="Project sections"
            className={styles["viewTabs"]}
          >
            <TabsTrigger value="status">Status</TabsTrigger>
            <TabsTrigger value="record">Project Log</TabsTrigger>
            <TabsTrigger value="asks">Asks</TabsTrigger>
            {goals.available && builder ? (
              <TabsTrigger value="goals">Goals</TabsTrigger>
            ) : null}
            <TabsTrigger value="organizations">Organizations</TabsTrigger>
            <TabsTrigger value="vouches">Vouches</TabsTrigger>
          </TabsList>
          <TabsContent value="status" className={styles["viewPanel"]}>
            <ProjectStatus projectId={projectView.id} />
          </TabsContent>
          <TabsContent value="record" keepMounted>
            {workRecord}
          </TabsContent>
          <TabsContent value="asks" className={styles["viewPanel"]} keepMounted>
            <section className={styles["ask"]} aria-labelledby="ask-heading">
              <h2 id="ask-heading">Asks</h2>
              <p>
                {projectView.currentAsk ||
                  "What would help this project move forward?"}
              </p>
              {projectView.canEdit ? (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setEditingDetails(true)}
                  >
                    {projectView.currentAsk ? "Edit ask" : "Add an ask"}
                    <ArrowRight size={16} aria-hidden />
                  </Button>
                  <ProjectCohortShare
                    title={project.title}
                    body={projectView.currentAsk ?? ""}
                  />
                </>
              ) : null}
            </section>
          </TabsContent>
          {goals.available && builder ? (
            <TabsContent
              value="goals"
              className={styles["viewPanel"]}
              keepMounted
            >
              <ProjectGoals controller={goals} viewerId={builder.uid} />
            </TabsContent>
          ) : null}
          <TabsContent
            value="organizations"
            className={styles["viewPanel"]}
            keepMounted
          >
            <ProjectOrganizations
              ownerId={projectView.ownerId}
              projectId={projectView.id}
              canEdit={projectView.canEdit}
            />
          </TabsContent>
          <TabsContent
            value="vouches"
            className={styles["viewPanel"]}
            keepMounted
          >
            {projectView.canEdit ? (
              <AskForVouch
                projectId={projectView.id}
                projectTitle={projectView.title}
                isPublic={isPublic}
              />
            ) : (
              <section aria-labelledby="vouches-heading">
                <h2 id="vouches-heading">Vouches</h2>
                <p className={styles["readOnly"]}>
                  A Project Owner or co-owner can request a vouch from someone
                  who saw this work. They control which vouches appear publicly.
                </p>
              </section>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
