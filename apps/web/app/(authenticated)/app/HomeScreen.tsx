"use client";

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { Link } from "next-view-transitions";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { useAppData } from "./hooks/useAppData";
import { describeActor } from "./lib/workLog";
import styles from "./WorkIndex.module.css";

import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { PageShell } from "@/components/ui/Surface";
import { composePrivateWorkIndex } from "@/composition/privateWork";
import { ArrowRight, FolderOpen, Plus } from "@/icons";
import type { ProjectWorkProject } from "@/queries/yourWork";

const NewProjectModal = dynamic(
  () =>
    import("./components/NewProjectModal").then(
      (module) => module.NewProjectModal,
    ),
  { ssr: false },
);

function timestamp(value: Date | string | undefined | null): number {
  if (!value) {
    return 0;
  }
  const parsed = value instanceof Date ? value : new Date(value);
  const time = parsed.getTime();
  return Number.isNaN(time) ? 0 : time;
}

function timeAgo(value: Date | string | undefined | null): string {
  const time = timestamp(value);
  if (!time) {
    return "";
  }
  const seconds = Math.max(0, Math.floor((Date.now() - time) / 1000));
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
  return new Date(time).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function privacyLabel(project: ProjectWorkProject): string {
  switch (project.privacy) {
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

export function HomeScreen() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { viewState, setViewState, builder, projects, workEntries, fetchData } =
    useAppData();

  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [newProjectDraft, setNewProjectDraft] = useState("");
  const newProjectReturnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (searchParams.get("new") !== "1") {
      return;
    }
    setNewProjectDraft(searchParams.get("draft")?.slice(0, 4096) ?? "");
    setNewProjectOpen(true);
    window.history.replaceState({}, "", "/app");
  }, [searchParams]);

  useEffect(() => {
    const github = searchParams.get("github");
    if (github === "connected") {
      toast.success("GitHub connected");
    } else if (github === "error") {
      toast.error("GitHub connection failed");
    }
  }, [searchParams]);

  const openNewProject = useCallback(() => {
    newProjectReturnFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setNewProjectDraft("");
    setNewProjectOpen(true);
  }, []);

  const workIndex = useMemo(
    () =>
      builder
        ? composePrivateWorkIndex({
            viewerId: builder.uid,
            projects,
            entries: workEntries,
          })
        : { kind: "empty" as const, projects: [] },
    [builder, projects, workEntries],
  );
  const projectViews = useMemo(
    () =>
      [...workIndex.projects].sort(
        (left, right) =>
          timestamp(right.project.lastActiveAt) -
          timestamp(left.project.lastActiveAt),
      ),
    [workIndex.projects],
  );
  const recentEntries = useMemo(
    () =>
      projectViews
        .flatMap((view) =>
          view.entries.map((entry) => ({ entry, project: view.project })),
        )
        .sort(
          (left, right) =>
            timestamp(right.entry.occurredAt) -
            timestamp(left.entry.occurredAt),
        )
        .slice(0, 8),
    [projectViews],
  );

  if (viewState === "loading") {
    return (
      <PageShell
        contentClassName="max-w-reading md:pl-0 font-sans"
        aria-busy="true"
      >
        <div role="status" className="space-y-8" aria-live="polite">
          <span className="sr-only">Loading your work…</span>
          <div className="space-y-3">
            <Skeleton variant="title" className="h-8 w-44" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
          <div className="space-y-2">
            {[0, 1, 2].map((item) => (
              <Skeleton
                key={item}
                className="h-20 rounded-card border border-border bg-card"
              />
            ))}
          </div>
        </div>
      </PageShell>
    );
  }

  if (viewState === "error") {
    return (
      <PageShell contentClassName="max-w-reading md:pl-0 font-sans">
        <EmptyState
          variant="error"
          title="Could not load your work"
          description="Your projects are still there. Try loading the private workspace again."
          action={
            <Button
              onClick={() => {
                setViewState("loading");
                void fetchData();
              }}
            >
              Retry
            </Button>
          }
        />
      </PageShell>
    );
  }

  if (viewState === "not-signed-in") {
    return (
      <PageShell contentClassName="max-w-reading md:pl-0 font-sans">
        <EmptyState
          title="Sign in to see your work"
          description="Projects in this workspace stay private to their owners unless they are deliberately published."
          action={{ label: "Sign in", href: "/signin?redirect=%2Fapp" }}
        />
      </PageShell>
    );
  }

  if (viewState === "not-builder" || !builder) {
    return (
      <PageShell contentClassName="max-w-reading md:pl-0 font-sans">
        <EmptyState
          title="Start with one piece of work"
          description="Finish account setup, then add a link, repo, screenshot, or short description as your first private Project."
          action={{
            label: "Finish account setup",
            href: "/join?start=account&redirect=%2Fapp",
          }}
        />
      </PageShell>
    );
  }

  return (
    <PageShell contentClassName="max-w-5xl pb-20 font-sans md:pl-0">
      <header className="flex flex-wrap items-start justify-between gap-5 border-b border-border pb-7">
        <div className="min-w-0">
          <p className="text-xs font-medium text-foreground-secondary">
            {builder.name}
          </p>
          <h1 className="mt-2 text-[32px] font-semibold leading-[1.08] tracking-[-0.035em] text-foreground sm:text-[42px]">
            Your work
          </h1>
          <p className="mt-2 max-w-prose text-sm leading-6 text-foreground-secondary">
            Pick up where you left off, or bring something new.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ButtonLink
            render={<Link href="/app/profile" />}
            variant="secondary"
            size="sm"
          >
            Your profile
          </ButtonLink>
          {workIndex.kind !== "empty" ? (
            <Button size="sm" onClick={openNewProject}>
              <Plus size={15} aria-hidden />
              Add Project
            </Button>
          ) : null}
        </div>
      </header>

      <section aria-labelledby="projects-heading" className="mt-9">
        <div className="flex items-baseline justify-between gap-4">
          <h2
            id="projects-heading"
            className="text-base font-semibold text-foreground"
          >
            {projectViews.length > 0 ? "Continue your work" : "Start a Project"}
          </h2>
          <span className="text-xs tabular-nums text-foreground-tertiary">
            {projectViews.length}
          </span>
        </div>

        {workIndex.kind === "empty" ? (
          <EmptyState
            className="mt-5"
            icon={<FolderOpen />}
            title="What are you working on?"
            description="Start with a description or a link. Your Project stays private until you choose to share it."
            action={
              <Button size="sm" onClick={openNewProject}>
                <Plus size={14} aria-hidden />
                Add Project
              </Button>
            }
          />
        ) : (
          <ul className={styles["projects"]}>
            {projectViews.map(({ project }, index) => {
              const updated = timeAgo(project.lastActiveAt);
              const shared = project.access !== "owner";
              return (
                <li
                  key={`${project.ownerId}/${project.id}`}
                  className={styles["project"]}
                  data-leading={index === 0 || undefined}
                >
                  <Link
                    href={`/app/${project.id}`}
                    className={`${styles["projectLink"]} bp-hover-surface group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
                  >
                    <span className={styles["projectIcon"]}>
                      <FolderOpen size={17} strokeWidth={1.7} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className={styles["projectTitle"]}>
                          {project.title}
                        </span>
                        <span className="text-xs font-medium uppercase tracking-wide text-foreground-tertiary">
                          {shared ? "Shared · " : ""}
                          {privacyLabel(project)}
                        </span>
                      </span>
                      {project.description ? (
                        <span className={styles["projectDescription"]}>
                          {project.description}
                        </span>
                      ) : null}
                    </span>
                    {updated ? (
                      <span className="hidden shrink-0 text-xs text-foreground-tertiary sm:block">
                        {updated}
                      </span>
                    ) : null}
                    <ArrowRight
                      size={15}
                      className="shrink-0 text-foreground-tertiary transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                      aria-hidden
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {recentEntries.length > 0 ? (
        <section aria-labelledby="recent-heading" className="mt-12">
          <h2
            id="recent-heading"
            className="text-base font-semibold text-foreground"
          >
            Recent work
          </h2>
          <ul className="mt-3 divide-y divide-border">
            {recentEntries.map(({ entry, project }) => {
              const actor = describeActor(entry.source);
              const content = (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-foreground">
                      {entry.title || entry.githubMessage || "Update"}
                    </span>
                    <span className="mt-1 flex flex-wrap gap-x-2 text-xs text-foreground-tertiary">
                      <span>{project.title}</span>
                      <span>{actor.label}</span>
                      <span>
                        {entry.visibility === "public" ? "Public" : "Private"}
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-foreground-tertiary">
                    {timeAgo(entry.occurredAt)}
                  </span>
                </>
              );
              return (
                <li key={entry.id}>
                  <Link
                    href={`/app/${project.id}`}
                    className="flex min-h-14 items-center gap-4 rounded-control px-1 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {content}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <NewProjectModal
        open={newProjectOpen}
        onClose={() => setNewProjectOpen(false)}
        onCreated={(projectId) => {
          void fetchData();
          if (projectId) {
            router.push(`/app/${encodeURIComponent(projectId)}`);
          }
        }}
        initialValue={newProjectDraft}
        finalFocus={newProjectReturnFocusRef.current}
      />
    </PageShell>
  );
}
