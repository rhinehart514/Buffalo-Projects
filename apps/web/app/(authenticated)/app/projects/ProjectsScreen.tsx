"use client";

import {
  ExternalLink,
  FolderOpen,
  GitBranch,
  Gauge,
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
  lastActiveText,
  projectStatusPill,
  proofReadinessOf,
  visibilityBadge,
  type ProjectFilterKey,
} from "./projects-proof-triage";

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
  PageHeader,
  PageShell,
  StatusPill,
  Surface,
} from "@/components/ui-next";
import { getIdToken } from "@/lib/getIdToken";
import { useAuthStore } from "@/stores/authStore";
import type { Project } from "@/types/accelerator";

// ── Project Card ────────────────────────────────────────────────────

function evidenceLinkLabel(value: string) {
  try {
    const url = new URL(value);
    return url.hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
}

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
  const readiness = proofReadinessOf(project);
  const pill = projectStatusPill(readiness.status);
  const visibility = visibilityBadge(project);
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
              <Badge
                variant={readiness.variant}
                size="sm"
                animated={false}
                className="gap-1 rounded-full"
              >
                <Gauge size={12} strokeWidth={1.6} />
                {readiness.score}/100
              </Badge>
              <Badge
                variant={visibility.variant}
                size="sm"
                animated={false}
                className="rounded-full"
              >
                {visibility.label}
              </Badge>
              {(project.evidenceBindings?.customUrls ?? [])
                .slice(0, 3)
                .map((url) => (
                  <Badge
                    key={url}
                    variant="secondary"
                    size="sm"
                    animated={false}
                    className="max-w-[150px] truncate"
                  >
                    {evidenceLinkLabel(url)}
                  </Badge>
                ))}
            </div>

            <p className="mt-3 line-clamp-2 text-[13px] leading-5 text-foreground-secondary">
              <span className="font-medium text-foreground">
                {readiness.label}.
              </span>{" "}
              {readiness.nextAction}
            </p>
            {readiness.missing.length > 0 && (
              <p className="mt-2 truncate text-[12px] text-foreground-tertiary">
                Missing: {readiness.missing.slice(0, 3).join(", ")}
              </p>
            )}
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
      </div>
    </div>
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
        acc.all += 1;
        return acc;
      },
      { all: 0, active: 0, shipped: 0, archived: 0 } as Record<
        ProjectFilterKey,
        number
      >,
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
        description="This permanently removes the project from the app and public page."
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={() => void confirmDelete()}
      />
    </PageShell>
  );
}
