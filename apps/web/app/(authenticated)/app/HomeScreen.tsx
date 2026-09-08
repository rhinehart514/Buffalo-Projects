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
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { PageShell } from "@/components/ui/Surface";
import { composePrivateWorkIndex } from "@/composition/privateWork";
import { ArrowRight, FolderOpen, Plus, Search, MapPin } from "@/icons";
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

  const [query, setQuery] = useState("");
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [newProjectDraft, setNewProjectDraft] = useState("");
  const newProjectReturnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (viewState !== "ready" || !builder || searchParams.get("new") !== "1") {
      return;
    }
    setNewProjectDraft(searchParams.get("draft")?.slice(0, 4096) ?? "");
    setNewProjectOpen(true);
    window.history.replaceState({}, "", "/app");
  }, [builder, searchParams, viewState]);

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

  const filteredProjects = projectViews.filter(({ project }) =>
    `${project.title} ${project.description} ${project.currentAsk ?? ""}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );

  return (
    <PageShell contentClassName={styles["page"]}>
      <header className={styles["header"]}>
        <div>
          <p className={styles["eyebrow"]}>{builder.name}</p>
          <h1 className={styles["title"]}>Your work</h1>
          <p className={styles["intro"]}>Pick up where you left off.</p>
        </div>
        <div className={styles["headerActions"]}>
          <ButtonLink
            render={<Link href="/app/profile" />}
            variant="secondary"
            size="sm"
          >
            Your profile
          </ButtonLink>
          <Button size="sm" onClick={openNewProject}>
            <Plus size={16} aria-hidden />
            Add Project
          </Button>
        </div>
      </header>

      <div className={styles["layout"]}>
        <section
          aria-labelledby="projects-heading"
          className={styles["projectSection"]}
        >
          <div className={styles["sectionHeading"]}>
            <h2 id="projects-heading">
              {projectViews.length ? "Your projects" : "Start a Project"}
            </h2>
            <span className={styles["count"]}>{projectViews.length}</span>
          </div>
          {projectViews.length > 0 ? (
            <div className={styles["search"]}>
              <Search size={18} aria-hidden />
              <Input
                aria-label="Find a project"
                placeholder="Find a project…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              {query ? (
                <Button variant="ghost" size="sm" onClick={() => setQuery("")}>
                  Clear
                </Button>
              ) : null}
            </div>
          ) : null}
          {workIndex.kind === "empty" ? (
            <div className={styles["empty"]}>
              <FolderOpen size={32} strokeWidth={1.5} aria-hidden />
              <h3>What are you working on?</h3>
              <p>
                Bring a rough idea, a link, or something already underway. Keep
                the details and what happens next together.
              </p>
              <Button variant="secondary" onClick={openNewProject}>
                Start your first project
                <ArrowRight size={16} aria-hidden />
              </Button>
              <span>New projects start private.</span>
            </div>
          ) : filteredProjects.length === 0 ? (
            <EmptyState
              title="No matching projects"
              description="Try another name, description, or current ask."
              action={
                <Button variant="secondary" onClick={() => setQuery("")}>
                  Clear search
                </Button>
              }
            />
          ) : (
            <ul className={styles["projects"]}>
              {filteredProjects.map(({ project, entries }, index) => (
                <li
                  key={`${project.ownerId}/${project.id}`}
                  className={styles["project"]}
                  data-leading={(index === 0 && !query) || undefined}
                >
                  <Link
                    href={`/app/${project.id}`}
                    className={styles["projectLink"]}
                  >
                    <span className={styles["projectMeta"]}>
                      <span>
                        {index === 0 && !query ? "Last active" : "Project"}
                      </span>
                      <span>
                        {project.access !== "owner" ? "Shared · " : ""}
                        {privacyLabel(project)}
                      </span>
                    </span>
                    <span className={styles["projectTitle"]}>
                      {project.title}
                    </span>
                    {project.description ? (
                      <span className={styles["projectDescription"]}>
                        {project.description}
                      </span>
                    ) : null}
                    {index === 0 && !query && project.currentAsk ? (
                      <span className={styles["currentAsk"]}>
                        <span>Current ask</span>
                        {project.currentAsk}
                      </span>
                    ) : null}
                    <span className={styles["projectFoot"]}>
                      <span>
                        {timeAgo(project.lastActiveAt)}
                        {entries.length > 0
                          ? ` · ${entries.length} ${entries.length === 1 ? "update" : "updates"}`
                          : ""}
                      </span>
                      <span className={styles["continue"]}>
                        {index === 0 && !query
                          ? "Continue project"
                          : "Open project"}
                        <ArrowRight size={18} aria-hidden />
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className={styles["aside"]}>
          <section aria-labelledby="recent-heading">
            <div className={styles["sectionHeading"]}>
              <h2 id="recent-heading">Recent work</h2>
            </div>
            {recentEntries.length > 0 ? (
              <ul className={styles["activity"]}>
                {recentEntries.map(({ entry, project }) => (
                  <li key={entry.id}>
                    <Link
                      href={`/app/${project.id}`}
                      className={styles["activityLink"]}
                    >
                      <span className={styles["activityDot"]} aria-hidden />
                      <span className={styles["activityContent"]}>
                        <span className={styles["activityTitle"]}>
                          {entry.title || entry.githubMessage || "Update"}
                        </span>
                        <span className={styles["activityProject"]}>
                          {project.title}
                        </span>
                        <span className={styles["activityMeta"]}>
                          {describeActor(entry.source).label} ·{" "}
                          {timeAgo(entry.occurredAt)} ·{" "}
                          {entry.visibility === "public" ? "Public" : "Private"}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles["quiet"]}>
                Updates you add to your projects appear here.
              </p>
            )}
          </section>
          <section
            className={styles["discovery"]}
            aria-labelledby="local-heading"
          >
            <MapPin size={24} strokeWidth={1.5} aria-hidden />
            <h2 id="local-heading">Find what you need nearby.</h2>
            <p>People, places, and opportunities in Buffalo.</p>
            <Link href="/" className={styles["discoveryLink"]}>
              Explore the map
              <ArrowRight size={16} aria-hidden />
            </Link>
            <div className={styles["discoveryLinks"]}>
              <Link href="/spaces">Spaces</Link>
              <Link href="/events">Events</Link>
              <Link href="/jobs">Jobs</Link>
            </div>
          </section>
        </aside>
      </div>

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
