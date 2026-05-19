"use client";

import { ExternalLink, Github, Globe, Plus, Settings, Zap } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { useAppData } from "./hooks/useAppData";

import {
  Button,
  EmptyState,
  GlassCard,
  PageHeader,
  PageShell,
  Skeleton,
} from "@/components/ui-next";
import { cn } from "@/lib/utils";
import type { Opportunity, Project, WorkEntry } from "@/types/accelerator";

function timeAgo(date: Date | string | undefined | null): string {
  if (!date) {
    return "";
  }
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  const seconds = Math.floor((Date.now() - d.getTime()) / 1000);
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
  return `${Math.floor(seconds / 604800)}w ago`;
}

function formatActivityDate(date: Date | string | undefined | null): string {
  if (!date) {
    return "";
  }
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  const now = new Date();
  const diffDays = Math.floor(
    (now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24),
  );
  if (diffDays === 0) {
    return "Today";
  }
  if (diffDays === 1) {
    return "Yesterday";
  }
  if (diffDays < 7) {
    return `${diffDays} days ago`;
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

interface ProjectCardProps {
  project: Project;
}

function ProjectCard({ project }: ProjectCardProps) {
  const isLive = project.projectUrl || project.privacy === "public";

  return (
    <Link href={`/app/projects/${project.id}`}>
      <GlassCard
        interactive
        animated
        size="sm"
        className="flex h-full min-h-[120px] flex-col justify-between"
      >
        <div>
          <h3 className="line-clamp-1 text-[15px] font-semibold text-foreground">
            {project.title}
          </h3>
          {project.description && (
            <p className="mt-1 line-clamp-2 text-[13px] text-foreground-secondary">
              {project.description}
            </p>
          )}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-[12px] text-foreground-secondary">
            {timeAgo(project.lastActiveAt)}
          </span>
          <span
            className={cn(
              "flex items-center gap-1.5 text-[12px] font-medium",
              isLive ? "text-success" : "text-foreground-secondary",
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                isLive ? "bg-success" : "bg-foreground-secondary/50",
              )}
            />
            {isLive ? "live" : "draft"}
          </span>
        </div>
      </GlassCard>
    </Link>
  );
}

function NewProjectCard({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="h-full min-h-[120px]">
      <GlassCard
        interactive
        animated
        size="sm"
        className="flex h-full min-h-[120px] flex-col items-center justify-center gap-2 border-dashed"
      >
        <Plus
          size={20}
          strokeWidth={1.5}
          className="text-foreground-secondary"
        />
        <span className="text-[13px] font-medium text-foreground-secondary">
          New project
        </span>
      </GlassCard>
    </button>
  );
}

interface ShipLogEntryProps {
  entry: WorkEntry;
  projectTitle?: string;
}

function ShipLogEntry({ entry, projectTitle }: ShipLogEntryProps) {
  const sourceIcon =
    entry.source === "github_commit" || entry.source === "github_release" ? (
      <Github size={14} strokeWidth={1.5} />
    ) : (
      <Zap size={14} strokeWidth={1.5} />
    );

  return (
    <div className="flex items-start gap-3 py-2.5">
      <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-glass-fill-elevated text-foreground-secondary">
        {sourceIcon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-1 text-[13px] text-foreground">
          {entry.title}
          {projectTitle && (
            <span className="text-foreground-secondary"> → {projectTitle}</span>
          )}
        </p>
        <p className="mt-0.5 text-[12px] text-foreground-secondary">
          {formatActivityDate(entry.createdAt)}
          {entry.source !== "manual" && (
            <span className="ml-1.5 opacity-60">
              via {entry.source.replace("_", " ")}
            </span>
          )}
        </p>
      </div>
    </div>
  );
}

interface OpportunityCardProps {
  opportunity: Opportunity;
  isEligible: boolean;
  missingRequirement?: string;
}

function OpportunityCard({
  opportunity,
  isEligible,
  missingRequirement,
}: OpportunityCardProps) {
  return (
    <GlassCard size="sm" className="flex h-full flex-col justify-between">
      <div>
        <h4 className="line-clamp-1 text-[14px] font-semibold text-foreground">
          {opportunity.title}
        </h4>
        <p className="mt-1 line-clamp-2 text-[12px] text-foreground-secondary">
          {opportunity.description}
        </p>
      </div>
      <div className="mt-3 flex items-center justify-between">
        {isEligible ? (
          <span className="flex items-center gap-1.5 text-[12px] font-medium text-success">
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            Eligible
          </span>
        ) : (
          <span className="text-[12px] text-warning">
            {missingRequirement || "Requirements not met"}
          </span>
        )}
        {opportunity.deadline && (
          <span className="text-[11px] text-foreground-secondary">
            {opportunity.deadline}
          </span>
        )}
      </div>
      {isEligible && (
        <Button asChild size="sm" variant="secondary" className="mt-3 w-full">
          <a href={opportunity.link} target="_blank" rel="noopener noreferrer">
            Apply
          </a>
        </Button>
      )}
    </GlassCard>
  );
}

interface SourceChipProps {
  name: string;
  connected: boolean;
  icon: React.ReactNode;
  onClick?: () => void;
}

function SourceChip({ name, connected, icon, onClick }: SourceChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors",
        connected
          ? "border-success/30 bg-success/10 text-success"
          : "border-glass-border bg-glass-fill text-foreground-secondary hover:border-glass-border-hover hover:bg-glass-fill-elevated",
      )}
    >
      {icon}
      {name}
      {connected ? (
        <span className="h-1.5 w-1.5 rounded-full bg-success" />
      ) : (
        <Plus size={14} strokeWidth={1.5} />
      )}
    </button>
  );
}

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

function NewProjectModal({ open, onClose, onCreated }: NewProjectModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [liveUrl, setLiveUrl] = useState("");
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    if (!title.trim()) {
      toast.error("Project name is required");
      return;
    }
    setCreating(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const token = await getAuth().currentUser?.getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      const res = await fetch("/api/builder/projects", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          githubRepoUrl: repoUrl.trim() || undefined,
          projectUrl: liveUrl.trim() || undefined,
          privacy: "link",
        }),
      });
      if (!res.ok) {
        toast.error("Could not create project");
        return;
      }
      toast.success("Project created");
      setTitle("");
      setDescription("");
      setRepoUrl("");
      setLiveUrl("");
      onClose();
      onCreated();
    } catch {
      toast.error("Could not create project");
    } finally {
      setCreating(false);
    }
  };

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <button
        type="button"
        className="absolute inset-0 bg-background/80 backdrop-blur-sm"
        onClick={onClose}
        aria-label="Close modal"
      />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-glass-border bg-glass-fill-strong p-6 shadow-2xl backdrop-blur-surface">
        <h2 className="text-[18px] font-semibold text-foreground">
          New project
        </h2>
        <div className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="project-title"
              className="mb-1.5 block text-[13px] font-medium text-foreground-secondary"
            >
              Name
            </label>
            <input
              id="project-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="My project"
              className="h-10 w-full rounded-xl border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none placeholder:text-foreground-secondary/50 focus:border-primary/40"
            />
          </div>
          <div>
            <label
              htmlFor="project-description"
              className="mb-1.5 block text-[13px] font-medium text-foreground-secondary"
            >
              One-liner
            </label>
            <input
              id="project-description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What it does in one sentence"
              className="h-10 w-full rounded-xl border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none placeholder:text-foreground-secondary/50 focus:border-primary/40"
            />
          </div>
          <div>
            <label
              htmlFor="project-repo"
              className="mb-1.5 block text-[13px] font-medium text-foreground-secondary"
            >
              Repo URL{" "}
              <span className="font-normal text-foreground-secondary/60">
                (optional)
              </span>
            </label>
            <input
              id="project-repo"
              type="url"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/you/repo"
              className="h-10 w-full rounded-xl border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none placeholder:text-foreground-secondary/50 focus:border-primary/40"
            />
          </div>
          <div>
            <label
              htmlFor="project-live"
              className="mb-1.5 block text-[13px] font-medium text-foreground-secondary"
            >
              Live URL{" "}
              <span className="font-normal text-foreground-secondary/60">
                (optional)
              </span>
            </label>
            <input
              id="project-live"
              type="url"
              value={liveUrl}
              onChange={(e) => setLiveUrl(e.target.value)}
              placeholder="https://myproject.com"
              className="h-10 w-full rounded-xl border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none placeholder:text-foreground-secondary/50 focus:border-primary/40"
            />
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="ghost" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="secondary"
            size="md"
            onClick={() => void handleCreate()}
            disabled={creating}
          >
            {creating ? "Creating..." : "Create"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function HomeScreen() {
  const searchParams = useSearchParams();
  const {
    viewState,
    setViewState,
    builder,
    projects,
    workEntries,
    opportunities,
    fetchData,
  } = useAppData();

  const [newProjectOpen, setNewProjectOpen] = useState(false);

  useEffect(() => {
    if (searchParams.get("new") === "1") {
      setNewProjectOpen(true);
      window.history.replaceState({}, "", "/app");
    }
  }, [searchParams]);

  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const recentEntries = [...workEntries]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
    .slice(0, 7);

  const sortedProjects = [...projects].sort(
    (a, b) =>
      new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime(),
  );

  const hasGithub = Boolean(builder?.githubUsername);

  const handleGitHubConnect = useCallback(async () => {
    try {
      const { getAuth } = await import("firebase/auth");
      const token = await getAuth().currentUser?.getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      const res = await fetch("/api/github/connect", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        toast.error("GitHub connection unavailable");
        return;
      }
      const data = (await res.json()) as { url?: string };
      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      toast.error("GitHub connection failed");
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("github") === "connected") {
      toast.success("GitHub connected");
    }
    if (params.get("github") === "error") {
      toast.error("GitHub connection failed");
    }
  }, []);

  if (viewState === "loading") {
    return (
      <PageShell contentClassName="max-w-[1000px]">
        <Skeleton variant="card" className="h-[400px]" />
      </PageShell>
    );
  }

  if (viewState === "error") {
    return (
      <PageShell contentClassName="max-w-[760px]">
        <EmptyState
          title="Could not load"
          description="Something went wrong loading your workspace."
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

  if (viewState === "not-builder" || !builder) {
    return (
      <PageShell contentClassName="max-w-[760px]">
        <EmptyState
          title="Create your identity"
          description="Set up your builder profile to start tracking projects."
          action={{ label: "Get started", href: "/app/settings" }}
        />
      </PageShell>
    );
  }

  const publicHref = builder.handle ? `/b/${builder.handle}` : "/app/settings";

  return (
    <PageShell contentClassName="max-w-[1000px] pb-24">
      <PageHeader
        eyebrow="Buffalo Projects"
        title={`Welcome back${builder.name ? `, ${builder.name.split(" ")[0]}` : ""}`}
        description="Track what you build, ship updates, unlock opportunities."
        actions={
          <>
            <Button asChild variant="ghost" leftIcon={<Settings size={16} />}>
              <Link href="/app/settings">Settings</Link>
            </Button>
            <Button
              asChild
              variant="secondary"
              leftIcon={<ExternalLink size={16} />}
            >
              <Link href={publicHref}>Your page</Link>
            </Button>
          </>
        }
      />

      <section className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-foreground">
            Projects
          </h2>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<Plus size={14} />}
            onClick={() => setNewProjectOpen(true)}
          >
            New
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {sortedProjects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
          <NewProjectCard onClick={() => setNewProjectOpen(true)} />
        </div>
      </section>

      <section className="mt-10">
        <h2 className="mb-4 text-[15px] font-semibold text-foreground">
          This week
        </h2>
        <GlassCard size="md">
          {recentEntries.length === 0 ? (
            <p className="py-4 text-center text-[13px] text-foreground-secondary">
              Activity appears when you ship
            </p>
          ) : (
            <div className="divide-y divide-glass-border/50">
              {recentEntries.map((entry) => (
                <ShipLogEntry
                  key={entry.id}
                  entry={entry}
                  projectTitle={
                    entry.projectId
                      ? projectMap.get(entry.projectId)?.title
                      : undefined
                  }
                />
              ))}
            </div>
          )}
        </GlassCard>
      </section>

      <section className="mt-10">
        <h2 className="mb-4 text-[15px] font-semibold text-foreground">
          Opportunities
        </h2>
        {opportunities.length === 0 ? (
          <GlassCard size="md">
            <p className="py-4 text-center text-[13px] text-foreground-secondary">
              No opportunities right now
            </p>
          </GlassCard>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {opportunities.slice(0, 3).map((opp) => {
              const isEligible = projects.length > 0 && hasGithub;
              return (
                <OpportunityCard
                  key={opp.id}
                  opportunity={opp}
                  isEligible={isEligible}
                  missingRequirement={!hasGithub ? "Connect GitHub" : undefined}
                />
              );
            })}
          </div>
        )}
      </section>

      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-foreground">Sources</h2>
          <Link
            href="/app/settings"
            className="text-[13px] font-medium text-foreground-secondary hover:text-foreground"
          >
            Manage
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          <SourceChip
            name="GitHub"
            connected={hasGithub}
            icon={<Github size={14} strokeWidth={1.5} />}
            onClick={hasGithub ? undefined : () => void handleGitHubConnect()}
          />
          <SourceChip
            name="Live URL"
            connected={projects.some((p) => p.projectUrl)}
            icon={<Globe size={14} strokeWidth={1.5} />}
          />
        </div>
      </section>

      <NewProjectModal
        open={newProjectOpen}
        onClose={() => setNewProjectOpen(false)}
        onCreated={() => void fetchData()}
      />
    </PageShell>
  );
}
