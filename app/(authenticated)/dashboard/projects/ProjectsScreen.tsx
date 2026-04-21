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
import {
  GlassCard,
  StatCard,
  InlineBadge,
  EmptyState,
  Button,
} from "@/components/ui-next";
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
          <div className="h-4 bg-[rgba(255,255,255,0.06)] rounded w-1/3" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <GlassCard key={i} className="p-5 space-y-3">
                <div className="h-5 bg-[rgba(255,255,255,0.06)] rounded w-2/3" />
                <div className="h-3 bg-[rgba(255,255,255,0.06)] rounded w-full" />
                <div className="h-3 bg-[rgba(255,255,255,0.06)] rounded w-1/2" />
              </GlassCard>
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
          <GlassCard className="p-5 space-y-4">
            <h3 className="text-sm font-medium text-[#EAEDF3]">New Project</h3>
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
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => void handleCreateProject()}
                disabled={!formData.title.trim() || submitting}
              >
                {submitting ? "Creating..." : "Create Project"}
              </Button>
            </div>
          </GlassCard>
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
          <div className="grid grid-cols-3 gap-3 mb-6">
            <StatCard label="Projects" value={projects.length} />
            <StatCard
              label="Public"
              value={projects.filter((p) => p.privacy === "public").length}
            />
            <StatCard label="Work Entries" value={workEntries.length} />
          </div>
        )}

        {/* ── Empty State ──────────────────────────────────────── */}
        {projects.length === 0 && !showForm && !showImport && (
          <EmptyState
            icon={<IconFolders size={24} stroke={1.5} />}
            title="No projects yet"
            description="Projects show up on your project page. Add what you're working on — side projects, class work, anything you're building."
            action={
              <div className="flex items-center justify-center gap-3">
                {builder.githubUsername && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setShowImport(true)}
                  >
                    <IconDownload size={14} className="mr-1.5" />
                    Import from GitHub
                  </Button>
                )}
                <Button size="sm" onClick={() => setShowForm(true)}>
                  Add manually
                </Button>
              </div>
            }
          />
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
  const privacyVariant =
    project.privacy === "public"
      ? "success"
      : project.privacy === "link"
        ? "info"
        : project.privacy === "encrypted"
          ? "warning"
          : "default";

  const PrivacyIcon =
    project.privacy === "public"
      ? IconWorld
      : project.privacy === "link"
        ? IconShare
        : project.privacy === "encrypted"
          ? IconShieldLock
          : IconLock;

  const privacyLabel =
    project.privacy === "public"
      ? "Public"
      : project.privacy === "link"
        ? "Shared"
        : project.privacy === "encrypted"
          ? "Encrypted"
          : "Private";

  const entryCount = workEntries.filter(
    (e) => e.projectId === project.id,
  ).length;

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
        className="block no-underline cursor-pointer"
      >
        <GlassCard className="p-5 space-y-3 hover:border-[rgba(255,255,255,0.1)]">
          {/* Title + Privacy */}
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-semibold text-[#EAEDF3] tracking-tight">
              {project.title}
            </h3>
            <InlineBadge
              variant={privacyVariant}
              className="h-6 px-2 text-[10px]"
            >
              <PrivacyIcon size={10} className="mr-1" />
              {privacyLabel}
            </InlineBadge>
          </div>

          {/* Description */}
          {project.description && (
            <p className="text-sm text-[#8B8FA5] line-clamp-3 leading-relaxed">
              {project.description}
            </p>
          )}

          {/* Meta row */}
          <div className="flex items-center gap-3 text-[10px] text-[#5C6078]">
            {lastActive && (
              <span className="flex items-center gap-1">
                <IconClock size={10} />
                {lastActive}
              </span>
            )}
            {entryCount > 0 && (
              <InlineBadge variant="default" className="h-5 px-2 text-[10px]">
                {entryCount} entr{entryCount !== 1 ? "ies" : "y"}
              </InlineBadge>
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
                  className="flex items-center gap-1.5 rounded-full bg-[rgba(59,130,246,0.06)] border border-[rgba(59,130,246,0.125)] px-3 py-1 text-xs text-[#3B82F6]/80 hover:text-[#3B82F6] transition-all"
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
                  className="flex items-center gap-1.5 rounded-full bg-[rgba(255,255,255,0.024)] border border-[rgba(255,255,255,0.063)] px-3 py-1 text-xs text-[#8B8FA5] hover:text-[#EAEDF3] transition-all"
                >
                  <IconBrandGithub size={12} />
                  <span>GitHub</span>
                </a>
              )}
            </div>
          )}
        </GlassCard>
      </Link>
    </m.div>
  );
}
