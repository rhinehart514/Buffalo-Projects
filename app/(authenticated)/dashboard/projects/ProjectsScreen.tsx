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
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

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

function StatusDot({ status }: { status: "active" | "shipped" | "archived" }) {
  const color =
    status === "shipped"
      ? "#5CB85C"
      : status === "active"
        ? "#3B82F6"
        : "#5C6078";
  return (
    <span
      className="inline-block h-2 w-2 shrink-0 rounded-full"
      style={{ backgroundColor: color }}
      aria-hidden
    />
  );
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
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [menuOpen]);

  const status = statusOf(project);
  const initial = project.title.charAt(0).toUpperCase();
  const publicProjectHref = builderHandle
    ? `/b/${builderHandle}/${project.id}`
    : null;

  return (
    <div className="group relative">
      <Link
        href={`/dashboard/projects/${project.id}`}
        className="block overflow-hidden rounded-[20px] border border-[#FFFFFF10] bg-[#FFFFFF06] backdrop-blur-[56px] shadow-[0_8px_40px_rgba(0,0,0,0.1),inset_0_1px_0_rgba(255,255,255,0.03)] transition-shadow hover:border-[#FFFFFF18] hover:shadow-[0_12px_48px_rgba(0,0,0,0.15)]"
      >
        {/* Thumbnail */}
        <div className="relative h-[160px] overflow-hidden bg-[rgba(255,255,255,0.03)]">
          {project.coverImageUrl ? (
            <img
              src={project.coverImageUrl}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <span
                className="text-[48px] font-bold text-[#EAEDF3] font-[family-name:var(--font-geist)]"
                style={{ opacity: 0.4 }}
              >
                {initial}
              </span>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="px-5 pb-5 pt-4">
          <h3 className="truncate text-[18px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
            {project.title}
          </h3>
          <div className="mt-2 flex items-center gap-2 text-[13px] text-[#5C6078]">
            <GitBranch size={14} strokeWidth={1.5} />
            <span className="truncate">
              {project.githubRepoUrl
                ? project.githubRepoUrl.replace(/^https?:\/\//, "")
                : "no repo"}
            </span>
            <StatusDot status={status} />
          </div>
          <p className="mt-1 text-[12px] text-[#5C6078]">
            {lastActiveText(project.lastActiveAt)}
          </p>

          {/* Tag row */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {(project.evidenceBindings?.customUrls ?? [])
              .slice(0, 3)
              .map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center rounded-full bg-[#FFFFFF06] px-2 py-1 text-[11px] font-medium text-[#8B8FA5]"
                >
                  {tag}
                </span>
              ))}
          </div>
        </div>
      </Link>

      {/* Three-dot menu */}
      <div ref={menuRef} className="absolute right-3 top-3">
        <button
          aria-label="Project menu"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setMenuOpen((v) => !v);
          }}
          className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[rgba(10,13,20,0.6)] text-[#8B8FA5] backdrop-blur-md transition-colors hover:text-[#EAEDF3]"
        >
          <MoreHorizontal size={16} strokeWidth={1.5} />
        </button>

        {menuOpen && (
          <div className="absolute right-0 top-10 z-10 min-w-[180px] rounded-[14px] border border-[#FFFFFF10] bg-[#0F1320] p-2 shadow-[0_24px_60px_rgba(0,0,0,0.4)] backdrop-blur-[56px]">
            <Link
              href={`/dashboard/projects/${project.id}`}
              className="flex items-center gap-2 rounded-[10px] px-3 py-2 text-[13px] text-[#EAEDF3] hover:bg-[#FFFFFF08]"
              onClick={() => setMenuOpen(false)}
            >
              <Pencil size={14} strokeWidth={1.5} />
              Edit
            </Link>
            {builderHandle && (
              <a
                href={publicProjectHref ?? `/b/${builderHandle}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 rounded-[10px] px-3 py-2 text-[13px] text-[#EAEDF3] hover:bg-[#FFFFFF08]"
                onClick={() => setMenuOpen(false)}
              >
                <ExternalLink size={14} strokeWidth={1.5} />
                View project page
              </a>
            )}
            <button
              onClick={() => {
                setMenuOpen(false);
                onRequestVouch(project);
              }}
              className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-left text-[13px] text-[#EAEDF3] hover:bg-[#FFFFFF08]"
            >
              <Send size={14} strokeWidth={1.5} />
              Request project vouch
            </button>
            <button
              onClick={() => {
                setMenuOpen(false);
                onArchive(project);
              }}
              className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-left text-[13px] text-[#8B8FA5] hover:bg-[#FFFFFF08]"
            >
              <Archive size={14} strokeWidth={1.5} />
              Archive
            </button>
            <button
              onClick={() => {
                setMenuOpen(false);
                onDelete(project);
              }}
              className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-left text-[13px] text-[#E85D5D] hover:bg-[rgba(232,93,93,0.08)]"
            >
              <Trash2 size={14} strokeWidth={1.5} />
              Delete
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Filter chip ─────────────────────────────────────────────────────

function FilterChip({
  active,
  count,
  onClick,
  children,
}: {
  active: boolean;
  count: number;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium font-[family-name:var(--font-geist)] transition-colors ${
        active
          ? "border-[rgba(59,130,246,0.2)] bg-[rgba(59,130,246,0.1)] text-[#3B82F6]"
          : "border-[rgba(255,255,255,0.032)] bg-[rgba(255,255,255,0.02)] text-[#8B8FA5] hover:border-[rgba(255,255,255,0.063)] hover:bg-[rgba(255,255,255,0.04)] hover:text-[#EAEDF3]"
      }`}
    >
      {children}
      {count > 0 && <span className="text-[11px] text-[#5C6078]">{count}</span>}
    </button>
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
      return projects.sort((a, b) => {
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
      description: "Archived projects are hidden from your project page.",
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
    <div className="relative min-h-screen overflow-hidden">
      {/* Ambient glows */}
      <div
        className="pointer-events-none absolute h-[500px] w-[600px] rounded-full opacity-40"
        style={{
          left: 200,
          top: 80,
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.09) 0%, transparent 70%)",
        }}
      />

      <div className="relative z-10 max-w-[1100px] px-4 py-8 sm:px-8 md:pl-24">
        {/* Block 1 — Title Row */}
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h1 className="text-[28px] font-bold leading-[1.1] tracking-[-0.01em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
              Projects
            </h1>
            {projects.length > 0 && (
              <p className="mt-1 text-[13px] text-[#5C6078]">
                {projects.length} project{projects.length === 1 ? "" : "s"}
              </p>
            )}
          </div>
          <Link
            href="/dashboard/projects/new"
            className="inline-flex h-10 items-center gap-2 rounded-[12px] bg-[#EAEDF3] px-5 text-[13px] font-semibold text-[#0A0D14] shadow-[0_0_24px_rgba(59,130,246,0.18)] transition-colors hover:bg-white"
          >
            <Plus size={16} strokeWidth={1.5} />
            New project
          </Link>
        </div>

        {/* Block 2 — Filter Chips */}
        <div className="mb-6 flex gap-2 overflow-x-auto">
          {FILTERS.map((f) => (
            <FilterChip
              key={f.key}
              active={filter === f.key}
              count={counts[f.key]}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </FilterChip>
          ))}
        </div>

        {/* Block 3 — Project Card Grid */}
        {loading ? (
          <div className="grid grid-cols-2 gap-4">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="rounded-[20px] bg-[rgba(255,255,255,0.024)]"
              >
                <div className="h-[160px] rounded-t-[20px] bg-[rgba(255,255,255,0.03)]" />
                <div className="space-y-2 p-5">
                  <div className="h-5 w-2/3 rounded-md bg-[rgba(255,255,255,0.03)]" />
                  <div className="h-4 w-1/2 rounded-md bg-[rgba(255,255,255,0.03)]" />
                  <div className="h-4 w-1/3 rounded-md bg-[rgba(255,255,255,0.03)]" />
                </div>
              </div>
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-[20px] border border-[rgba(59,130,246,0.18)] bg-[#FFFFFF06] p-12 text-center backdrop-blur-[56px] shadow-[0_18px_80px_rgba(59,130,246,0.08)]">
            <FolderOpen
              size={32}
              strokeWidth={1.5}
              className="text-[#3B82F6]"
            />
            <h2 className="max-w-[460px] text-[20px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
              Create your first credible project page.
            </h2>
            <p className="max-w-[520px] text-[14px] leading-6 text-[#8B8FA5]">
              Start with a repo, live URL, or cover image so people see proof of
              the work immediately.
            </p>
            <div className="mt-2 flex gap-3">
              <Link
                href="/dashboard/projects/new"
                className="inline-flex h-10 items-center gap-2 rounded-[12px] bg-[#EAEDF3] px-5 text-[13px] font-semibold text-[#0A0D14]"
              >
                Import from GitHub
              </Link>
              <Link
                href="/dashboard/projects/new?manual=1"
                className="inline-flex h-10 items-center gap-2 rounded-[12px] px-5 text-[13px] font-medium text-[#8B8FA5] hover:text-[#EAEDF3]"
              >
                Create manually
              </Link>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-[20px] border border-[#FFFFFF10] bg-[#FFFFFF06] p-10 backdrop-blur-[56px]">
            <p className="text-[13px] text-[#8B8FA5]">
              No {FILTERS.find((f) => f.key === filter)?.label} projects.
            </p>
            <button
              onClick={() => setFilter("all")}
              className="text-[13px] font-medium text-[#3B82F6] hover:text-[#60A5FA]"
            >
              Clear filter
            </button>
          </div>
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
      </div>
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-project-title"
            className="w-full max-w-[420px] rounded-[20px] border border-[#FFFFFF10] bg-[#0F1320] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.45)]"
          >
            <h2
              id="delete-project-title"
              className="text-[18px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]"
            >
              Delete {deleteTarget.title}?
            </h2>
            <p className="mt-2 text-[13px] leading-5 text-[#8B8FA5]">
              This permanently removes the project from your dashboard and proof
              page.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="inline-flex h-10 items-center rounded-[12px] px-4 text-[13px] font-medium text-[#8B8FA5] hover:bg-[#FFFFFF08] hover:text-[#EAEDF3] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                disabled={deleting}
                className="inline-flex h-10 items-center rounded-[12px] bg-[#E85D5D] px-4 text-[13px] font-semibold text-white hover:bg-[#F87171] disabled:opacity-50"
              >
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
