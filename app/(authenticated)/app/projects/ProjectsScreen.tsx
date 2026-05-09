"use client";

import {
  Archive,
  ExternalLink,
  FolderOpen,
  GitBranch,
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
  Badge,
  Button,
  ConfirmDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  EmptyState,
  Filter,
  MetricTile,
  PageHeader,
  PageShell,
  StatusPill,
  Surface,
} from "@/components/ui-next";
import { getIdToken } from "@/lib/getIdToken";
import { useAuthStore } from "@/stores/authStore";
import type { Project } from "@/types/accelerator";

// ── Types ───────────────────────────────────────────────────────────

type FilterKey = "all" | "active" | "shipped" | "archived";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "shipped", label: "Shipped" },
  { key: "archived", label: "Archived" },
];

// Heuristic — Project type doesn't have explicit status, so derive.
function statusOf(p: Project): "active" | "shipped" | "archived" {
  if (p.privacy === "private") {
    return "archived";
  }
  if (p.projectUrlStatus === "live") {
    return "shipped";
  }
  return "active";
}

function lastActiveText(d: Date | string | undefined | null): string {
  if (!d) {
    return "No activity yet";
  }
  const date = d instanceof Date ? d : new Date(d);
  if (isNaN(date.getTime())) {
    return "No activity yet";
  }
  const diff = Date.now() - date.getTime();
  const hours = Math.floor(diff / 3600000);
  if (hours < 1) {
    return "Active just now";
  }
  if (hours < 24) {
    return `Active ${hours}h ago`;
  }
  const days = Math.floor(hours / 24);
  if (days === 1) {
    return "Last logged 1 day ago";
  }
  return `Last logged ${days} days ago`;
}

function projectStatusPill(status: "active" | "shipped" | "archived") {
  if (status === "shipped") {
    return { status: "live" as const, label: "Shipped" };
  }
  if (status === "archived") {
    return { status: "archived" as const, label: "Archived" };
  }
  return { status: "building" as const, label: "Active" };
}

// ── Project Card ────────────────────────────────────────────────────

function ProjectCardItem({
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
  const status = statusOf(project);
  const pill = projectStatusPill(status);
  const initial = project.title.charAt(0).toUpperCase();
  const publicProjectPath = builderHandle
    ? `/b/${builderHandle}/${project.slug || project.id}`
    : null;
  const publicProjectHref =
    publicProjectPath && project.privacy === "link" && project.shareToken
      ? `${publicProjectPath}?token=${encodeURIComponent(project.shareToken)}`
      : publicProjectPath;

  return (
    <div className="group relative">
      <Link href={`/app/projects/${project.id}`} className="block">
        <Surface
          variant="panel"
          radius="lg"
          padding="none"
          interactive
          className="overflow-hidden"
        >
          <div className="relative h-[160px] overflow-hidden bg-glass-fill">
            {project.coverImageUrl ? (
              <img
                src={project.coverImageUrl}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <span className="font-[family-name:var(--font-geist)] text-[48px] font-bold text-foreground/40">
                  {initial}
                </span>
              </div>
            )}
          </div>

          <div className="px-5 pb-5 pt-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="truncate font-[family-name:var(--font-geist)] text-[18px] font-semibold text-foreground">
                {project.title}
              </h3>
              <StatusPill
                status={pill.status}
                label={pill.label}
                className="h-7 shrink-0 px-2.5"
              />
            </div>
            <div className="mt-2 flex items-center gap-2 text-[13px] text-foreground-secondary">
              <GitBranch size={14} strokeWidth={1.5} className="shrink-0" />
              <span className="truncate">
                {project.githubRepoUrl
                  ? project.githubRepoUrl.replace(/^https?:\/\//, "")
                  : "No repo connected"}
              </span>
            </div>
            <p className="mt-1 text-[12px] text-foreground-secondary">
              {lastActiveText(project.lastActiveAt)}
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {(project.evidenceBindings?.customUrls ?? [])
                .slice(0, 3)
                .map((tag) => (
                  <Badge
                    key={tag}
                    variant="secondary"
                    size="sm"
                    animated={false}
                  >
                    {tag}
                  </Badge>
                ))}
            </div>
          </div>
        </Surface>
      </Link>

      <div className="absolute right-3 top-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="secondary"
              size="icon-sm"
              aria-label="Project menu"
              className="bg-glass-fill-strong text-foreground-secondary hover:text-foreground"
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
                  View project proof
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
              <Archive size={14} strokeWidth={1.5} />
              Archive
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
      </div>
    </div>
  );
}

// ── Main Screen ─────────────────────────────────────────────────────

export function ProjectsScreen() {
  const { user, loading: authLoading, builderHandle } = useAuthStore();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterKey>("all");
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
        const s = statusOf(p);
        acc[s] += 1;
        acc.all += 1;
        return acc;
      },
      { all: 0, active: 0, shipped: 0, archived: 0 } as Record<
        FilterKey,
        number
      >,
    );
  }, [projects]);

  const filtered = useMemo(() => {
    if (filter === "all") {
      return [...projects].sort((a, b) => {
        const ta =
          a.lastActiveAt instanceof Date
            ? a.lastActiveAt.getTime()
            : new Date(a.lastActiveAt as unknown as string).getTime();
        const tb =
          b.lastActiveAt instanceof Date
            ? b.lastActiveAt.getTime()
            : new Date(b.lastActiveAt as unknown as string).getTime();
        return tb - ta;
      });
    }
    return projects.filter((p) => statusOf(p) === filter);
  }, [projects, filter]);

  const handleArchive = (p: Project) => {
    toast(`Archive ${p.title}?`, {
      description: "Archived projects are hidden from your public profile.",
      action: {
        label: "Archive",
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
                toast.error("Couldn't archive project");
                return;
              }
              toast.success("Archived");
            } catch {
              setProjects(previous);
              toast.error("Couldn't archive project");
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
        title="Proof objects people can inspect."
        description="Add the projects, repos, live URLs, and shipped work that make your page worth opening."
        actions={
          <Button asChild size="lg">
            <Link href="/app/projects/new">
              <Plus size={16} strokeWidth={1.5} />
              Add project
            </Link>
          </Button>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <MetricTile value={projects.length} label="Projects" />
        <MetricTile value={counts.shipped} label="Live or shipped" />
        <MetricTile value={counts.active} label="In motion" />
      </div>

      <div className="mb-6 flex gap-2 overflow-x-auto">
        {FILTERS.map((f) => (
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
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2].map((i) => (
            <Surface
              key={i}
              variant="panel"
              padding="none"
              className="overflow-hidden"
            >
              <div className="h-[160px] rounded-t-[16px] bg-glass-fill" />
              <div className="space-y-2 p-5">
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
          title="Add your first project proof."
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
          title={`No ${FILTERS.find((f) => f.key === filter)?.label} projects.`}
          action={
            <Button variant="link" size="sm" onClick={() => setFilter("all")}>
              Clear filter
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((p) => (
            <ProjectCardItem
              key={p.id}
              project={p}
              onArchive={handleArchive}
              onDelete={handleDelete}
              onRequestVouch={(project) => void handleRequestVouch(project)}
              builderHandle={builderHandle}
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
        description="This permanently removes the project from your dashboard and public page."
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={() => void confirmDelete()}
      />
    </PageShell>
  );
}
