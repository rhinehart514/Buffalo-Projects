"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Link } from "next-view-transitions";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { NewProjectModal } from "./components/NewProjectModal";
import { ProfileModal } from "./components/ProfileModal";
import { useAppData } from "./hooks/useAppData";
import { describeActor } from "./lib/workLog";
import styles from "./WorkIndex.module.css";

import { YourCohorts } from "@/cohorts/CohortConnections";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { PageShell } from "@/components/ui/Surface";
import { composePrivateWorkIndex } from "@/composition/privateWork";
import { ArrowRight, FolderOpen, Plus, Search, LockKeyhole } from "@/icons";
import { NextStepsSummary } from "@/next-steps/NextSteps";
import type { ProjectWorkProject } from "@/queries/yourWork";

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
  const {
    viewState,
    setViewState,
    builder,
    projects,
    projectsError,
    workEntries,
    fetchData,
  } = useAppData();

  const [profileOpen, setProfileOpen] = useState(false);
  const profileReturnFocus = useRef<HTMLElement | null>(null);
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
      <PageShell contentClassName={styles["page"]} aria-busy="true">
        <div className={styles["loading"]} role="status">
          <h1 className={styles["title"]}>Home</h1>
          <p>Loading your projects…</p>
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
        <h1 className="text-4xl font-semibold">Home</h1>
        <YourCohorts />
        <EmptyState
          title="Keep your own projects"
          description="Add a builder profile when you want to keep project work. Your cohort participation is already available."
          action={{
            label: "Add your builder profile",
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
          <h1 className={styles["title"]}>Home</h1>
          <p className={styles["intro"]}>
            Your projects and saved finds around Buffalo.
          </p>
        </div>
        <div className={styles["headerActions"]}>
          <Button
            variant="secondary"
            size="sm"
            onClick={(event) => {
              profileReturnFocus.current = event.currentTarget;
              setProfileOpen(true);
            }}
          >
            Edit profile
          </Button>
          {(projectViews.length > 0 || projectsError) && (
            <Button size="sm" onClick={openNewProject}>
              <Plus size={16} aria-hidden />
              Add project
            </Button>
          )}
        </div>
      </header>
      <YourCohorts />

      <div className={styles["layout"]}>
        <section
          aria-labelledby="projects-heading"
          className={styles["projectSection"]}
        >
          <div className={styles["sectionHeading"]}>
            <h2 id="projects-heading">Projects</h2>
            {!projectsError && (
              <span className={styles["count"]}>{projectViews.length}</span>
            )}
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
          {projectsError ? (
            <EmptyState
              variant="error"
              title="Your projects couldn’t load"
              description="Try again to see your projects. Your work hasn’t been changed."
              action={
                <Button variant="secondary" onClick={() => void fetchData()}>
                  Try again
                </Button>
              }
            />
          ) : workIndex.kind === "empty" ? (
            <div className={styles["empty"]}>
              <FolderOpen size={32} strokeWidth={1.5} aria-hidden />
              <h3>Start with what you have.</h3>
              <p>A photograph, a link, or a few words can become a project.</p>
              <Button onClick={openNewProject}>
                <Plus size={20} aria-hidden />
                Add your first project
                <ArrowRight size={16} aria-hidden />
              </Button>
              <span className={styles["privateNote"]}>
                <LockKeyhole size={16} aria-hidden />
                New projects start private.
              </span>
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
          <NextStepsSummary collection />
          {recentEntries.length > 0 && (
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
                            {entry.visibility === "public"
                              ? "Public"
                              : "Private"}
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
          )}
        </aside>
      </div>

      <section className={styles["encrypted"]} aria-label="Encrypted projects">
        <Link href="/app/private">
          <LockKeyhole size={18} aria-hidden />
          Encrypted projects <ArrowRight size={16} aria-hidden />
        </Link>
      </section>

      {profileOpen && (
        <ProfileModal
          open
          onClose={() => {
            setProfileOpen(false);
            void fetchData();
          }}
          finalFocus={profileReturnFocus.current}
        />
      )}
      <NewProjectModal
        open={newProjectOpen}
        onClose={() => {
          setNewProjectOpen(false);
          void fetchData();
        }}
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
