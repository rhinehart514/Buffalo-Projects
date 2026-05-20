"use client";

import { ArrowLeft, ArrowUpRight, Github, Pencil, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button, PageShell, Skeleton, Surface } from "@/components/ui-next";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { Project, WorkEntry } from "@/types/accelerator";

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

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

function formatMonth(date: Date | string | undefined | null): string {
  if (!date) {
    return "";
  }
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

// ─── Edit Modal ──────────────────────────────────────────────────────

interface EditModalProps {
  project: Project;
  onClose: () => void;
  onSaved: () => void;
}

function EditModal({ project, onClose, onSaved }: EditModalProps) {
  const [title, setTitle] = useState(project.title);
  const [description, setDescription] = useState(project.description ?? "");
  const [repoUrl, setRepoUrl] = useState(project.githubRepoUrl ?? "");
  const [liveUrl, setLiveUrl] = useState(project.projectUrl ?? "");
  const [stage, setStage] = useState(project.stage ?? "building");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!title.trim()) {
      toast.error("Title required");
      return;
    }
    setSaving(true);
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
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          githubRepoUrl: repoUrl.trim() || null,
          projectUrl: liveUrl.trim() || null,
          stage,
        }),
      });
      if (!res.ok) {
        toast.error("Could not save");
        return;
      }
      toast.success("Saved");
      onSaved();
      onClose();
    } catch {
      toast.error("Could not save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-[480px] rounded-2xl border border-glass-border bg-background p-6">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-[17px] font-semibold text-foreground">
            Edit project
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-foreground-secondary hover:text-foreground"
          >
            <X size={18} />
          </button>
        </div>
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-foreground-secondary">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-10 w-full rounded-xl border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none placeholder:text-foreground-secondary/50 focus:border-primary/40"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-foreground-secondary">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full resize-none rounded-xl border border-glass-border bg-background px-3 py-2.5 text-[14px] text-foreground outline-none placeholder:text-foreground-secondary/50 focus:border-primary/40"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-foreground-secondary">
                Repository
              </label>
              <input
                type="text"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="github.com/..."
                className="h-10 w-full rounded-xl border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none placeholder:text-foreground-secondary/50 focus:border-primary/40"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-foreground-secondary">
                Live URL
              </label>
              <input
                type="text"
                value={liveUrl}
                onChange={(e) => setLiveUrl(e.target.value)}
                placeholder="yoursite.com"
                className="h-10 w-full rounded-xl border border-glass-border bg-background px-3 text-[14px] text-foreground outline-none placeholder:text-foreground-secondary/50 focus:border-primary/40"
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-foreground-secondary">
              Stage
            </label>
            <div className="flex gap-2">
              {(["building", "launching", "scaling"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStage(s)}
                  className={cn(
                    "flex-1 rounded-xl border px-3 py-2 text-[13px] font-medium capitalize transition-colors",
                    stage === s
                      ? "border-primary/40 bg-primary/10 text-foreground"
                      : "border-glass-border bg-background text-foreground-secondary hover:bg-glass-fill",
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="ghost" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="secondary"
            size="md"
            onClick={() => void handleSave()}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Screen ─────────────────────────────────────────────────────

interface ProjectDetailScreenProps {
  projectId: string;
}

export function ProjectDetailScreen({ projectId }: ProjectDetailScreenProps) {
  const { user, loading: authLoading } = useAuthStore();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [project, setProject] = useState<Project | null>(null);
  const [workEntries, setWorkEntries] = useState<WorkEntry[]>([]);
  const [editOpen, setEditOpen] = useState(false);
  const [hasGithub, setHasGithub] = useState(false);
  const [newEntry, setNewEntry] = useState("");
  const [addingEntry, setAddingEntry] = useState(false);

  const fetchProject = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) {
        setLoading(false);
        return;
      }
      const headers = { Authorization: `Bearer ${token}` };

      const [projRes, entriesRes, builderRes] = await Promise.all([
        fetch(`/api/builder/projects/${projectId}`, { headers }),
        fetch(`/api/builder/work-entries?projectId=${projectId}&limit=50`, {
          headers,
        }),
        fetch("/api/builder", { headers }),
      ]);

      if (!projRes.ok) {
        router.replace("/app");
        return;
      }

      const projData = (await projRes.json()) as { project: Project };
      setProject(projData.project);

      if (entriesRes.ok) {
        const entriesData = (await entriesRes.json()) as {
          entries: WorkEntry[];
        };
        setWorkEntries(entriesData.entries ?? []);
      }

      if (builderRes.ok) {
        const builderData = (await builderRes.json()) as {
          builder: { githubUsername?: string } | null;
        };
        setHasGithub(Boolean(builderData.builder?.githubUsername));
      }
    } catch {
      toast.error("Could not load project");
    } finally {
      setLoading(false);
    }
  }, [projectId, router]);

  useEffect(() => {
    if (authLoading) {
      return;
    }
    if (!user) {
      router.replace("/signin?redirect=/app");
      return;
    }
    void fetchProject();
  }, [user, authLoading, fetchProject, router]);

  const handleAddEntry = async () => {
    if (!newEntry.trim() || addingEntry) {
      return;
    }
    setAddingEntry(true);
    try {
      const token = await getIdToken();
      if (!token) {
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
          title: newEntry.trim(),
        }),
      });
      if (res.ok) {
        setNewEntry("");
        void fetchProject();
      }
    } catch {
      toast.error("Could not add entry");
    } finally {
      setAddingEntry(false);
    }
  };

  if (loading || authLoading) {
    return (
      <PageShell contentClassName="max-w-[900px]">
        <Skeleton variant="card" className="h-[400px]" />
      </PageShell>
    );
  }

  if (!project) {
    return (
      <PageShell contentClassName="max-w-[900px]">
        <div className="flex min-h-[300px] flex-col items-center justify-center text-center">
          <p className="text-[15px] text-foreground-secondary">
            Project not found
          </p>
          <Link
            href="/app"
            className="mt-4 text-[13px] font-medium text-primary hover:underline"
          >
            Go home
          </Link>
        </div>
      </PageShell>
    );
  }

  const sortedEntries = [...workEntries].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  const stageColors: Record<string, string> = {
    building: "bg-success/15 text-success",
    launching: "bg-primary/15 text-primary",
    scaling: "bg-primary/15 text-primary",
    testing: "bg-warning/15 text-warning",
    idea: "bg-foreground-secondary/15 text-foreground-secondary",
    research: "bg-foreground-secondary/15 text-foreground-secondary",
    planning: "bg-foreground-secondary/15 text-foreground-secondary",
  };
  const projectStage = project.stage ?? "building";

  return (
    <PageShell contentClassName="max-w-[900px] pb-24">
      {/* Back link */}
      <Link
        href="/app"
        className="mb-8 inline-flex items-center gap-2 text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
      >
        <ArrowLeft size={16} strokeWidth={1.5} />
        Home
      </Link>

      {/* Hero */}
      <Surface variant="glass" padding="lg" radius="lg" className="mb-8">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <h1 className="text-[24px] font-semibold tracking-tight text-foreground">
                {project.title}
              </h1>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize",
                  stageColors[projectStage] ?? stageColors["building"],
                )}
              >
                {projectStage}
              </span>
            </div>
            {project.description && (
              <p className="mt-2 max-w-[500px] text-[14px] leading-relaxed text-foreground-secondary">
                {project.description}
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {project.githubRepoUrl && (
                <a
                  href={project.githubRepoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-glass-border bg-glass-fill px-3 py-1.5 text-[13px] font-medium text-foreground transition-colors hover:bg-glass-fill-elevated"
                >
                  Repository
                  <ArrowUpRight size={12} strokeWidth={2} />
                </a>
              )}
              {project.projectUrl && (
                <a
                  href={
                    project.projectUrl.startsWith("http")
                      ? project.projectUrl
                      : `https://${project.projectUrl}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-glass-border bg-glass-fill px-3 py-1.5 text-[13px] font-medium text-foreground transition-colors hover:bg-glass-fill-elevated"
                >
                  Live site
                  <ArrowUpRight size={12} strokeWidth={2} />
                </a>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="rounded-lg p-2 text-foreground-secondary transition-colors hover:bg-glass-fill hover:text-foreground"
          >
            <Pencil size={16} strokeWidth={1.5} />
          </button>
        </div>
      </Surface>

      {/* Two columns */}
      <div className="grid gap-8 lg:grid-cols-[1fr,280px]">
        {/* Work log */}
        <div>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-foreground">Work</h2>
          </div>

          {/* Add entry input */}
          <div className="mb-6">
            <div className="flex gap-2">
              <input
                type="text"
                value={newEntry}
                onChange={(e) => setNewEntry(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    void handleAddEntry();
                  }
                }}
                placeholder="What did you ship?"
                className="h-11 flex-1 rounded-xl border border-glass-border bg-glass-fill px-4 text-[14px] text-foreground outline-none placeholder:text-foreground-secondary/50 focus:border-primary/40"
              />
              <Button
                variant="secondary"
                size="md"
                onClick={() => void handleAddEntry()}
                disabled={!newEntry.trim() || addingEntry}
                className="px-4"
              >
                <Plus size={16} strokeWidth={2} />
              </Button>
            </div>
          </div>

          {/* Entries */}
          {sortedEntries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-glass-border py-12 text-center">
              <p className="text-[14px] text-foreground-secondary">
                No entries yet
              </p>
              <p className="mt-1 text-[13px] text-foreground-secondary/60">
                Add your first update above
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {sortedEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="group flex items-start gap-4 rounded-lg px-3 py-3 transition-colors hover:bg-glass-fill/50"
                >
                  <span className="w-[60px] shrink-0 pt-0.5 text-[13px] tabular-nums text-foreground-secondary">
                    {formatDate(entry.createdAt)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] text-foreground">
                      {entry.title || entry.githubData?.message || "Update"}
                    </p>
                    <p className="mt-0.5 text-[12px] text-foreground-secondary/60">
                      {entry.source === "github_commit"
                        ? "github"
                        : entry.source === "github_release"
                          ? "github release"
                          : entry.source}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Details */}
          <div>
            <h3 className="mb-3 text-[13px] font-semibold uppercase tracking-wider text-foreground-secondary">
              Details
            </h3>
            <div className="space-y-3 text-[14px]">
              <div className="flex justify-between">
                <span className="text-foreground-secondary">Started</span>
                <span className="text-foreground">
                  {formatMonth(project.createdAt)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-foreground-secondary">Last update</span>
                <span className="text-foreground">
                  {sortedEntries[0] ? timeAgo(sortedEntries[0].createdAt) : "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-foreground-secondary">Entries</span>
                <span className="text-foreground">{workEntries.length}</span>
              </div>
            </div>
          </div>

          <div className="h-px bg-glass-border" />

          {/* Sources */}
          <div>
            <h3 className="mb-3 text-[13px] font-semibold uppercase tracking-wider text-foreground-secondary">
              Sources
            </h3>
            <div className="space-y-2">
              {hasGithub ? (
                <div className="flex items-center gap-2 rounded-lg border border-glass-border bg-glass-fill px-3 py-2.5">
                  <Github
                    size={16}
                    strokeWidth={1.5}
                    className="text-foreground"
                  />
                  <span className="text-[13px] text-foreground">GitHub</span>
                  <span className="ml-auto text-[11px] text-success">
                    Connected
                  </span>
                </div>
              ) : (
                <Link
                  href="/app/settings"
                  className="flex items-center gap-2 rounded-lg border border-dashed border-glass-border px-3 py-2.5 text-[13px] text-foreground-secondary transition-colors hover:border-glass-border-hover hover:bg-glass-fill"
                >
                  <Plus size={14} strokeWidth={1.5} />
                  Connect GitHub
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Edit modal */}
      {editOpen && (
        <EditModal
          project={project}
          onClose={() => setEditOpen(false)}
          onSaved={() => void fetchProject()}
        />
      )}
    </PageShell>
  );
}
