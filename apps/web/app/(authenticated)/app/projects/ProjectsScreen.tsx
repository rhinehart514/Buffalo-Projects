"use client";

import {
  ExternalLink,
  FolderOpen,
  LockKeyhole,
  MoreHorizontal,
  Pencil,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import {
  PROJECT_FILTERS,
  dateToTime,
  filterStatusOf,
  isRecentlyUpdated,
  lastActiveText,
  proofReadinessOf,
  type ProjectFilterKey,
} from "./projects-proof-triage";

import {
  Button,
  ConfirmDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  EmptyState,
  Filter,
  PageHeader,
  PageShell,
  ProjectRow,
  Surface,
} from "@/components/ui-next";
import { getIdToken } from "@/lib/getIdToken";
import { useAuthStore } from "@/stores/authStore";
import type { Project } from "@/types/accelerator";

// ── Project Row Actions ─────────────────────────────────────────────

function evidenceCountOf(project: Project) {
  return (
    (project.projectUrl ? 1 : 0) +
    (project.githubRepoUrl ? 1 : 0) +
    (project.coverImageUrl ? 1 : 0) +
    (project.evidenceBindings?.customUrls?.length ?? 0) +
    (project.proofStatements?.length ?? 0) +
    (project.skillEvidence?.length ?? 0)
  );
}

function rowReadinessOf(project: Project) {
  return filterStatusOf(project);
}

function ProjectRowMenu({
  project,
  onArchive,
  onDelete,
  onRequestVouch,
  builderHandle,
}: {
  project: Project;
  onArchive: (p: Project) => void;
  onDelete: (p: Project) => void;
  onRequestVouch: (p: Project) => void;
  builderHandle: string | null;
}) {
  const publicProjectPath = builderHandle
    ? `/b/${builderHandle}/${project.slug || project.id}`
    : null;
  const publicProjectHref =
    publicProjectPath && project.privacy === "link" && project.shareToken
      ? `${publicProjectPath}?token=${encodeURIComponent(project.shareToken)}`
      : publicProjectPath;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Project menu"
        >
          <MoreHorizontal size={16} strokeWidth={1.5} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href={`/app/projects/${project.id}`}>
            <Pencil size={14} strokeWidth={1.5} />
            Edit
          </Link>
        </DropdownMenuItem>
        {builderHandle && (
          <DropdownMenuItem asChild>
            <a
              href={publicProjectHref ?? `/b/${builderHandle}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink size={14} strokeWidth={1.5} />
              View project page
            </a>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onSelect={() => {
            onRequestVouch(project);
          }}
        >
          <Send size={14} strokeWidth={1.5} />
          Request project vouch
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            onArchive(project);
          }}
          className="text-foreground-secondary"
        >
          <LockKeyhole size={14} strokeWidth={1.5} />
          Make private
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          destructive
          onSelect={() => {
            onDelete(project);
          }}
        >
          <Trash2 size={14} strokeWidth={1.5} />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ── Main Screen ─────────────────────────────────────────────────────

export function ProjectsScreen() {
  const { user, loading: authLoading, builderHandle } = useAuthStore();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<ProjectFilterKey>("all");
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (authLoading) {
      return;
    }
    if (!user) {
      setLoading(false);
      return;
    }
    void (async () => {
      try {
        const token = await getIdToken();
        if (!token) {
          return;
        }
        const res = await fetch("/api/builder/projects", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { projects: Project[] };
          setProjects(data.projects ?? []);
        } else {
          toast.error("Couldn't load projects");
        }
      } catch {
        toast.error("Couldn't load projects");
      } finally {
        setLoading(false);
      }
    })();
  }, [user, authLoading]);

  const counts = useMemo(() => {
    return projects.reduce(
      (acc, p) => {
        const s = filterStatusOf(p);
        acc[s] += 1;
        if (isRecentlyUpdated(p)) {
          acc.recent += 1;
        }
        acc.all += 1;
        return acc;
      },
      {
        all: 0,
        ready: 0,
        "needs-evidence": 0,
        "private-risk": 0,
        recent: 0,
        draft: 0,
      } as Record<ProjectFilterKey, number>,
    );
  }, [projects]);

  const filtered = useMemo(() => {
    if (filter === "all") {
      return [...projects].sort((a, b) => {
        const readinessDelta =
          proofReadinessOf(a).score - proofReadinessOf(b).score;
        if (readinessDelta !== 0) {
          return readinessDelta;
        }
        return dateToTime(b.lastActiveAt) - dateToTime(a.lastActiveAt);
      });
    }
    if (filter === "recent") {
      return projects
        .filter((p) => isRecentlyUpdated(p))
        .sort(
          (a, b) => dateToTime(b.lastActiveAt) - dateToTime(a.lastActiveAt),
        );
    }
    return projects.filter((p) => filterStatusOf(p) === filter);
  }, [projects, filter]);

  const handleArchive = (p: Project) => {
    toast(`Make ${p.title} private?`, {
      description:
        "Private drafts stay in your workspace and stop appearing on your public page.",
      action: {
        label: "Make private",
        onClick: () => {
          void (async () => {
            const previous = projects;
            setProjects((prev) =>
              prev.map((project) =>
                project.id === p.id
                  ? { ...project, privacy: "private" }
                  : project,
              ),
            );
            try {
              const token = await getIdToken();
              if (!token) {
                setProjects(previous);
                return;
              }
              const res = await fetch(`/api/builder/projects/${p.id}`, {
                method: "PATCH",
                headers: {
                  Authorization: `Bearer ${token}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({ privacy: "private" }),
              });
              if (!res.ok) {
                setProjects(previous);
                toast.error("Couldn't make project private");
                return;
              }
              toast.success("Project is private");
            } catch {
              setProjects(previous);
              toast.error("Couldn't make project private");
            }
          })();
        },
      },
    });
  };

  const handleDelete = (p: Project) => {
    setDeleteTarget(p);
  };

  const handleRequestVouch = async (p: Project) => {
    try {
      const token = await getIdToken();
      if (!token) {
        return;
      }
      const res = await fetch("/api/builder/me/vouch-tokens", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          projectId: p.id,
          note: `Project vouch for ${p.title}`,
        }),
      });
      if (!res.ok) {
        toast.error("Couldn't create vouch link");
        return;
      }
      const data = (await res.json()) as { url: string };
      await navigator.clipboard.writeText(data.url);
      toast.success("Project vouch link copied");
    } catch {
      toast.error("Couldn't create vouch link");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    setDeleting(true);
    const target = deleteTarget;
    const previous = projects;
    try {
      const token = await getIdToken();
      if (!token) {
        return;
      }
      const res = await fetch(`/api/builder/projects/${target.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        toast.error("Couldn't delete project");
        return;
      }
      setProjects((prev) => prev.filter((p) => p.id !== target.id));
      setDeleteTarget(null);
      toast.success("Project deleted");
    } catch {
      setProjects(previous);
      toast.error("Couldn't delete project");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <PageShell>
      <PageHeader
        eyebrow="Projects"
        title="Triage the project your page should lead with."
        description="Open the weakest project first, add the missing evidence, then send the link that is actually ready."
        actions={
          <Button asChild size="lg">
            <Link href="/app/projects/new">
              <Plus size={16} strokeWidth={1.5} />
              Add project
            </Link>
          </Button>
        }
      />

      <div className="mb-6 flex gap-2 overflow-x-auto">
        {PROJECT_FILTERS.map((f) => (
          <Filter
            key={f.key}
            active={filter === f.key}
            onClick={() => setFilter(f.key)}
            className="h-8 gap-1.5 px-3.5 text-[13px]"
          >
            {f.label}
            {counts[f.key] > 0 && (
              <span className="text-[11px] opacity-60">{counts[f.key]}</span>
            )}
          </Filter>
        ))}
      </div>

      {loading ? (
        <div className="overflow-hidden rounded-card border border-glass-border bg-background">
          {[1, 2].map((i) => (
            <Surface
              key={i}
              variant="panel"
              radius="md"
              padding="md"
              className="border-0 border-b border-glass-border last:border-b-0"
            >
              <div className="space-y-2">
                <div className="h-5 w-2/3 rounded-md bg-glass-fill" />
                <div className="h-4 w-1/2 rounded-md bg-glass-fill" />
                <div className="h-4 w-1/3 rounded-md bg-glass-fill" />
              </div>
            </Surface>
          ))}
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={<FolderOpen size={32} strokeWidth={1.5} />}
          title="Add your first project page."
          description="Start with a repo, live URL, or cover image so people can inspect the work immediately."
          className="border-primary/20 bg-primary/[0.07]"
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild size="lg">
                <Link href="/app/projects/new">Import from GitHub</Link>
              </Button>
              <Button asChild variant="secondary" size="lg">
                <Link href="/app/projects/new?manual=1">Create manually</Link>
              </Button>
            </div>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={`No ${PROJECT_FILTERS.find((f) => f.key === filter)?.label} projects.`}
          action={
            <Button variant="link" size="sm" onClick={() => setFilter("all")}>
              Clear filter
            </Button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-card border border-glass-border bg-background">
          {filtered.map((p) => (
            <ProjectRow
              key={p.id}
              title={p.title}
              claim={
                p.description ||
                proofReadinessOf(p).nextAction ||
                "Add role, sources, evidence, and a clear claim."
              }
              readiness={rowReadinessOf(p)}
              evidenceCount={evidenceCountOf(p)}
              updatedAt={lastActiveText(p.lastActiveAt)}
              onClick={() => {
                window.location.href = `/app/projects/${p.id}`;
              }}
              action={
                <ProjectRowMenu
                  project={p}
                  onArchive={handleArchive}
                  onDelete={handleDelete}
                  onRequestVouch={(project) => void handleRequestVouch(project)}
                  builderHandle={builderHandle}
                />
              }
            />
          ))}
        </div>
      )}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
          }
        }}
        title={
          deleteTarget ? `Delete ${deleteTarget.title}?` : "Delete project?"
        }
        description="This permanently removes the project from the app and public page."
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={() => void confirmDelete()}
      />
    </PageShell>
  );
}
