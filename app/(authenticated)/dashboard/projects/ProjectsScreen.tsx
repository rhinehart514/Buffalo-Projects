"use client";

import {
  IconBrandGithub,
  IconClock,
  IconDownload,
  IconExternalLink,
  IconFolders,
  IconLock,
  IconPlus,
  IconShare,
  IconShieldLock,
  IconWorld,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { useCallback, useState } from "react";
import { toast } from "sonner";

import { GitHubImportPicker } from "../components/GitHubImportPicker";
import { useDashboardData } from "../hooks/useDashboardData";

import { PageShell } from "@/components/page-shell";
import { staggerContainer, staggerItem, liftHover } from "@/lib/animations";
import { useAuthStore } from "@/stores/authStore";
import type { Project, WorkEntry } from "@/types/accelerator";

export function ProjectsScreen() {
  const { user } = useAuthStore();

  const {
    viewState,
    setViewState,
    builder,
    projects,
    setProjects,
    workEntries,
    fetchData,
  } = useDashboardData();

  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    projectUrl: "",
    githubRepoUrl: "",
  });

  const handleCreateProject = useCallback(async () => {
    if (!formData.title.trim()) {
      toast.error("Project title is required.");
      return;
    }

    setSubmitting(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        toast.error("You need to be signed in.");
        return;
      }

      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/builder/projects", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: formData.title.trim(),
          description: formData.description.trim() || undefined,
          projectUrl: formData.projectUrl.trim() || undefined,
          githubRepoUrl: formData.githubRepoUrl.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const errorData: { error?: string } | null = await res
          .json()
          .then((d: { error?: string }) => d)
          .catch(() => null);
        toast.error(
          errorData?.error ?? "Couldn't create project. Please try again.",
        );
        return;
      }

      const result = (await res.json()) as { project: Project };
      setProjects((prev) => [...prev, result.project]);
      setFormData({
        title: "",
        description: "",
        projectUrl: "",
        githubRepoUrl: "",
      });
      setShowForm(false);
      toast.success("Project added!");
    } finally {
      setSubmitting(false);
    }
  }, [formData, setProjects]);

  // ── Loading ──────────────────────────────────────────────────────
  if (viewState === "loading") {
    return (
      <PageShell title="Projects" maxWidth="4xl">
        <div className="animate-pulse space-y-4">
          <div className="h-4 bg-zinc-800 rounded w-1/3" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-xl bg-zinc-800 p-5 space-y-3">
                <div className="h-5 bg-zinc-700 rounded w-2/3" />
                <div className="h-3 bg-zinc-700 rounded w-full" />
                <div className="h-3 bg-zinc-700 rounded w-1/2" />
              </div>
            ))}
          </div>
        </div>
      </PageShell>
    );
  }

  // ── Not signed in ────────────────────────────────────────────────
  if (viewState === "not-signed-in") {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-foreground">
            Sign in required
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            You need to be signed in to view your projects.
          </p>
          <Link
            href="/signin"
            className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  // ── Error ────────────────────────────────────────────────────────
  if (viewState === "error" || !builder) {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-foreground">
            Something went wrong
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            We couldn&apos;t load your projects. Please try again.
          </p>
          <button
            onClick={() => {
              setViewState("loading");
              void fetchData();
            }}
            className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // ── Not a builder ────────────────────────────────────────────────
  if (viewState === "not-builder") {
    return (
      <div className="flex items-center justify-center px-6 py-32">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold text-foreground">
            No builder profile
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            You need to create a builder profile first.
          </p>
          <Link
            href="/dashboard"
            className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all"
          >
            Go to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const displayName =
    user?.displayName ||
    builder.name ||
    user?.email?.split("@")[0] ||
    "Builder";

  return (
    <PageShell
      title="Projects"
      subtitle={`${displayName}'s projects`}
      maxWidth="4xl"
      action={
        <div className="flex items-center gap-2">
          {builder.githubUsername && (
            <button
              onClick={() => {
                setShowImport((v) => !v);
                setShowForm(false);
              }}
              className="flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-medium text-foreground hover:bg-secondary transition-all"
            >
              <IconDownload size={14} />
              Import from GitHub
            </button>
          )}
          <button
            onClick={() => {
              setShowForm((v) => !v);
              setShowImport(false);
            }}
            className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground hover:brightness-110 transition-all"
          >
            <IconPlus size={14} />
            Add project
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* ── Add Project Form ──────────────────────────────────── */}
        {showForm && (
          <div className="rounded-xl border border-border bg-card p-5 space-y-4">
            <h3 className="text-sm font-medium text-foreground">New Project</h3>
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="project-title"
                  className="block text-xs font-medium text-muted-foreground mb-1.5"
                >
                  Title <span className="text-destructive">*</span>
                </label>
                <input
                  id="project-title"
                  type="text"
                  value={formData.title}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="My awesome project"
                  className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20"
                />
              </div>
              <div>
                <label
                  htmlFor="project-description"
                  className="block text-xs font-medium text-muted-foreground mb-1.5"
                >
                  Description
                </label>
                <textarea
                  id="project-description"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder="What does this project do?"
                  rows={3}
                  className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20 resize-none"
                />
              </div>
              <div>
                <label
                  htmlFor="project-url"
                  className="block text-xs font-medium text-muted-foreground mb-1.5"
                >
                  Project URL
                </label>
                <input
                  id="project-url"
                  type="url"
                  value={formData.projectUrl}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      projectUrl: e.target.value,
                    }))
                  }
                  placeholder="https://myproject.com"
                  className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20"
                />
              </div>
              <div>
                <label
                  htmlFor="project-github"
                  className="block text-xs font-medium text-muted-foreground mb-1.5"
                >
                  GitHub URL
                </label>
                <input
                  id="project-github"
                  type="url"
                  value={formData.githubRepoUrl}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      githubRepoUrl: e.target.value,
                    }))
                  }
                  placeholder="https://github.com/you/repo"
                  className="w-full rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => setShowForm(false)}
                className="rounded-full border border-border bg-card px-4 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => void handleCreateProject()}
                disabled={!formData.title.trim() || submitting}
                className="rounded-full bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground hover:brightness-110 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              >
                {submitting ? "Creating..." : "Create Project"}
              </button>
            </div>
          </div>
        )}

        {/* ── GitHub Import Picker ────────────────────────────── */}
        {showImport && (
          <GitHubImportPicker
            onClose={() => setShowImport(false)}
            onImported={(imported) => {
              setProjects((prev) => [...prev, ...imported]);
            }}
          />
        )}

        {/* ── Stats Bar ── */}
        {projects.length > 0 && (
          <div className="flex items-center gap-6 rounded-xl border border-border bg-card px-5 py-3 mb-6">
            <div>
              <p className="text-lg font-bold text-foreground tabular-nums">
                {projects.length}
              </p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                Projects
              </p>
            </div>
            <div className="h-8 w-px bg-border" />
            <div>
              <p className="text-lg font-bold text-foreground tabular-nums">
                {projects.filter((p) => p.privacy === "public").length}
              </p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                Public
              </p>
            </div>
            <div className="h-8 w-px bg-border" />
            <div>
              <p className="text-lg font-bold text-foreground tabular-nums">
                {workEntries.length}
              </p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                Work Entries
              </p>
            </div>
          </div>
        )}

        {/* ── Empty State ──────────────────────────────────────── */}
        {projects.length === 0 && !showForm && !showImport && (
          <m.div
            variants={staggerContainer}
            initial="initial"
            animate="animate"
            className="rounded-xl border border-dashed border-border bg-card/50 p-16 text-center"
          >
            <m.div
              variants={staggerItem}
              className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-secondary mb-4"
            >
              <IconFolders
                size={24}
                className="text-muted-foreground"
                stroke={1.5}
              />
            </m.div>
            <m.p
              variants={staggerItem}
              className="text-sm font-medium text-foreground"
            >
              No projects yet
            </m.p>
            <m.p
              variants={staggerItem}
              className="mt-1 text-xs text-muted-foreground max-w-xs mx-auto"
            >
              Projects show up on your project page. Add what you&apos;re
              working on — side projects, class work, anything you&apos;re
              building.
            </m.p>
            <m.div
              variants={staggerItem}
              className="mt-5 flex items-center justify-center gap-3"
            >
              {builder.githubUsername && (
                <button
                  onClick={() => setShowImport(true)}
                  className="flex items-center gap-1.5 rounded-full border border-border bg-card px-5 py-2 text-xs font-medium text-foreground hover:bg-secondary transition-all"
                >
                  <IconDownload size={14} />
                  Import from GitHub
                </button>
              )}
              <button
                onClick={() => setShowForm(true)}
                className="rounded-full bg-primary px-5 py-2 text-xs font-medium text-primary-foreground hover:brightness-110 transition-all"
              >
                Add manually
              </button>
            </m.div>
          </m.div>
        )}

        {/* ── Project Grid ─────────────────────────────────────── */}
        {projects.length > 0 && (
          <m.div
            variants={staggerContainer}
            initial="initial"
            animate="animate"
            className="grid grid-cols-1 md:grid-cols-2 gap-5"
          >
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                workEntries={workEntries}
              />
            ))}
          </m.div>
        )}
      </div>
    </PageShell>
  );
}

// ── Project Card ────────────────────────────────────────────────────

function ProjectCard({
  project,
  workEntries = [],
}: {
  project: Project;
  workEntries?: WorkEntry[];
}) {
  const privacyConfig = {
    public: {
      icon: IconWorld,
      label: "Public",
      className: "text-emerald-400 border-emerald-400/20 bg-emerald-400/5",
    },
    private: {
      icon: IconLock,
      label: "Private",
      className: "text-muted-foreground border-border bg-secondary",
    },
    link: {
      icon: IconShare,
      label: "Shared",
      className: "text-blue-400 border-blue-400/20 bg-blue-400/5",
    },
    encrypted: {
      icon: IconShieldLock,
      label: "Encrypted",
      className: "text-amber-400 border-amber-400/20 bg-amber-400/5",
    },
  } as const;

  const privacy = privacyConfig[project.privacy];
  const PrivacyIcon = privacy.icon;

  // Count work entries linked to this project
  const entryCount = workEntries.filter(
    (e) => e.projectId === project.id,
  ).length;

  // Format last active
  const lastActive = project.lastActiveAt
    ? new Date(project.lastActiveAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      })
    : null;

  return (
    <m.div variants={staggerItem} {...liftHover}>
      <Link
        href={`/dashboard/projects/${project.id}`}
        className="block rounded-xl border border-border bg-card p-5 space-y-3 hover:border-foreground/10 transition-all no-underline cursor-pointer"
      >
        {/* Title + Privacy */}
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-semibold text-foreground tracking-tight">
            {project.title}
          </h3>
          <span
            className={`inline-flex items-center gap-1 shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${privacy.className}`}
          >
            <PrivacyIcon size={10} />
            {privacy.label}
          </span>
        </div>

        {/* Description */}
        {project.description && (
          <p className="text-sm text-muted-foreground line-clamp-3 leading-relaxed">
            {project.description}
          </p>
        )}

        {/* Meta row */}
        <div className="flex items-center gap-3 text-[10px] text-muted-foreground/60">
          {lastActive && (
            <span className="flex items-center gap-1">
              <IconClock size={10} />
              {lastActive}
            </span>
          )}
          {entryCount > 0 && (
            <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
              {entryCount} entr{entryCount !== 1 ? "ies" : "y"}
            </span>
          )}
        </div>

        {/* Links */}
        {(project.projectUrl || project.githubRepoUrl) && (
          <div
            className="flex items-center gap-3 pt-1"
            onClick={(e) => e.stopPropagation()}
          >
            {project.projectUrl && (
              <a
                href={project.projectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 rounded-full bg-primary/5 border border-primary/15 px-3 py-1 text-xs text-primary/80 hover:text-primary hover:border-primary/30 transition-all"
              >
                <IconExternalLink size={12} />
                <span>Site</span>
              </a>
            )}
            {project.githubRepoUrl && (
              <a
                href={project.githubRepoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 rounded-full bg-secondary border border-border px-3 py-1 text-xs text-muted-foreground hover:text-foreground hover:border-foreground/20 transition-all"
              >
                <IconBrandGithub size={12} />
                <span>GitHub</span>
              </a>
            )}
          </div>
        )}
      </Link>
    </m.div>
  );
}
