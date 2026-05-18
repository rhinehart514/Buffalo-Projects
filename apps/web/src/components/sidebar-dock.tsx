"use client";

import { AnimatePresence, m } from "framer-motion";
import {
  ArrowUpRight,
  FilePlus2,
  FolderOpen,
  Globe2,
  Home,
  LogOut,
  Settings,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { ANIMATIONS } from "@/lib/animations";
import { getIdToken } from "@/lib/getIdToken";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { Builder, Project } from "@/types/accelerator";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  external?: boolean;
}

function dateToTime(value: Date | string | undefined | null): number {
  if (!value) {
    return 0;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function projectHref(project: Project) {
  return `/app/${project.id}`;
}

function isActive(pathname: string, href: string, exact?: boolean): boolean {
  if (exact) {
    return pathname === href;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLink({
  item,
  active,
  onClick,
}: {
  item: NavItem;
  active: boolean;
  onClick?: () => void;
}) {
  const Icon = item.icon;
  const className = cn(
    "group flex min-h-10 items-center gap-3 rounded-control px-3 text-sm font-medium transition-colors",
    active
      ? "bg-primary/10 text-primary ring-1 ring-inset ring-primary/20"
      : "text-foreground-secondary hover:bg-glass-fill-elevated hover:text-foreground",
  );
  const content = (
    <>
      <Icon size={16} strokeWidth={1.8} className="shrink-0" />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.external && (
        <ArrowUpRight
          size={13}
          strokeWidth={1.8}
          className="shrink-0 opacity-45 transition-opacity group-hover:opacity-80"
        />
      )}
    </>
  );

  if (item.external) {
    return (
      <a
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        aria-current={active ? "page" : undefined}
        className={className}
        onClick={onClick}
      >
        {content}
      </a>
    );
  }

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={className}
      onClick={onClick}
    >
      {content}
    </Link>
  );
}

function ProjectNavLink({
  project,
  active,
  onClick,
}: {
  project: Project;
  active: boolean;
  onClick?: () => void;
}) {
  const visibility =
    project.privacy === "public"
      ? "Public"
      : project.privacy === "link"
        ? "Link"
        : "Private";

  return (
    <Link
      href={projectHref(project)}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={cn(
        "block rounded-control px-3 py-2 transition-colors",
        active
          ? "bg-foreground text-background"
          : "text-foreground-secondary hover:bg-glass-fill-elevated hover:text-foreground",
      )}
    >
      <span className="block truncate text-sm font-medium">
        {project.title || "Untitled project"}
      </span>
      <span
        className={cn(
          "mt-1 block truncate text-[11px]",
          active ? "text-background/65" : "text-foreground-secondary",
        )}
      >
        {visibility} · {project.stage || "Project workspace"}
      </span>
    </Link>
  );
}

function useSidebarData() {
  const { user } = useAuthStore();
  const [builder, setBuilder] = useState<Builder | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    if (!user) {
      setBuilder(null);
      setProjects([]);
      setLoaded(true);
      return;
    }

    void (async () => {
      try {
        const token = await getIdToken();
        if (!token || cancelled) {
          return;
        }
        const headers = { Authorization: `Bearer ${token}` };
        const [builderRes, projectsRes] = await Promise.all([
          fetch("/api/builder", { headers }).catch(() => null),
          fetch("/api/builder/projects", { headers }).catch(() => null),
        ]);

        if (!cancelled && builderRes?.ok) {
          const data = (await builderRes.json()) as { builder: Builder | null };
          setBuilder(data.builder);
          if (data.builder?.handle) {
            useAuthStore.getState().setBuilderHandle(data.builder.handle);
          }
        }

        if (!cancelled && projectsRes?.ok) {
          const data = (await projectsRes.json()) as { projects: Project[] };
          setProjects(data.projects ?? []);
        }
      } finally {
        if (!cancelled) {
          setLoaded(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user]);

  const recentProjects = useMemo(
    () =>
      [...projects]
        .sort((a, b) => dateToTime(b.lastActiveAt) - dateToTime(a.lastActiveAt))
        .slice(0, 5),
    [projects],
  );

  return { builder, recentProjects, loaded };
}

function AccountFooter() {
  const { user, signOut } = useAuthStore();
  const [open, setOpen] = useState(false);
  const initial = (user?.displayName || user?.email || "U")
    .charAt(0)
    .toUpperCase();

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch {
      toast.error("Couldn't sign out. Try again.");
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label="Account menu"
        aria-expanded={open}
        className="flex w-full items-center gap-3 rounded-control px-3 py-2 text-left transition-colors hover:bg-glass-fill-elevated"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-xs font-semibold text-primary ring-1 ring-inset ring-primary/20">
          {user?.photoURL ? (
            <Image
              src={user.photoURL}
              alt=""
              width={32}
              height={32}
              className="h-full w-full object-cover"
              unoptimized
            />
          ) : (
            initial
          )}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-foreground">
            {user?.displayName || user?.email?.split("@")[0] || "Builder"}
          </span>
          {user?.email && (
            <span className="block truncate text-xs text-foreground-secondary">
              {user.email}
            </span>
          )}
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <>
            <button
              type="button"
              aria-label="Close account menu"
              className="fixed inset-0 z-40 cursor-default"
              onClick={() => setOpen(false)}
            />
            <m.div
              initial={{ opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={ANIMATIONS.transition.micro}
              className="absolute bottom-full left-0 z-50 mb-2 w-full rounded-panel border border-glass-border bg-surface-elevated p-2 shadow-2xl"
            >
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  void handleSignOut();
                }}
                className="flex w-full items-center gap-2 rounded-control px-2.5 py-2 text-sm text-foreground-secondary transition-colors hover:bg-glass-fill-elevated hover:text-foreground"
              >
                <LogOut size={16} strokeWidth={1.8} />
                Sign out
              </button>
            </m.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

export function SidebarDock() {
  const pathname = usePathname();
  const { builder, recentProjects, loaded } = useSidebarData();
  const publicHref = builder?.handle ? `/b/${builder.handle}` : "/app/settings";

  const utilityItems: NavItem[] = [
    { href: publicHref, label: "Public page", icon: Globe2, external: true },
    { href: "/app/settings", label: "Settings", icon: Settings },
  ];

  return (
    <m.aside
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={ANIMATIONS.transition.butter}
      aria-label="Product navigation"
      className={cn(
        "fixed inset-y-0 left-0 z-40 hidden w-72 flex-col md:flex",
        "border-r border-glass-border bg-background/95 shadow-xl",
      )}
    >
      <div className="flex min-h-0 flex-1 flex-col p-4">
        <Link
          href="/app"
          aria-label="Buffalo Projects"
          className="flex min-h-12 items-center gap-3 rounded-control px-2 transition-colors hover:bg-glass-fill-elevated"
        >
          <Image
            src="/logo.png"
            alt=""
            width={34}
            height={34}
            className="h-8 w-8 rounded-control"
            priority
          />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-foreground">
              Buffalo Projects
            </span>
            <span className="block truncate text-xs text-foreground-secondary">
              Evidence workspace
            </span>
          </span>
        </Link>

        <nav className="mt-5 space-y-5" aria-label="Workspace">
          <div className="space-y-1">
            <NavLink
              item={{ href: "/app", label: "Now", icon: Home, exact: true }}
              active={isActive(pathname, "/app", true)}
            />
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between px-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
                Projects
              </p>
              <Link
                href="/app/projects/new"
                aria-label="New project"
                className="rounded-control p-1 text-foreground-secondary transition-colors hover:bg-glass-fill-elevated hover:text-foreground"
              >
                <FilePlus2 size={15} strokeWidth={1.8} />
              </Link>
            </div>
            <div className="space-y-1">
              {recentProjects.map((project) => (
                <ProjectNavLink
                  key={project.id}
                  project={project}
                  active={isActive(pathname, projectHref(project), true)}
                />
              ))}
              {loaded && recentProjects.length === 0 && (
                <Link
                  href="/app/projects/new"
                  className="block rounded-control border border-dashed border-glass-border px-3 py-3 text-sm text-foreground-secondary transition-colors hover:border-primary/30 hover:bg-primary/5 hover:text-foreground"
                >
                  Add your first project
                </Link>
              )}
            </div>
          </div>
        </nav>

        <div className="mt-auto space-y-4 pt-5">
          <div className="space-y-1">
            {utilityItems.map((item) => (
              <NavLink
                key={item.href}
                item={item}
                active={!item.external && isActive(pathname, item.href)}
              />
            ))}
          </div>
          <AccountFooter />
        </div>
      </div>
    </m.aside>
  );
}

export function MobileCommandBar() {
  const pathname = usePathname();
  const { recentProjects } = useSidebarData();
  const currentProject = recentProjects[0];
  const items: NavItem[] = [
    { href: "/app", label: "Now", icon: Home, exact: true },
    {
      href: currentProject ? projectHref(currentProject) : "/app/projects/new",
      label: currentProject ? "Project" : "New",
      icon: currentProject ? FolderOpen : FilePlus2,
      exact: true,
    },
    { href: "/app/settings", label: "Settings", icon: Settings },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className={cn(
        "fixed inset-x-3 bottom-3 z-50 grid grid-cols-3 gap-1 rounded-shell p-1 md:hidden",
        "border border-glass-border bg-surface-elevated/95 shadow-2xl backdrop-blur-xl",
      )}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = isActive(pathname, item.href, item.exact);
        return (
          <Link
            key={`${item.href}-${item.label}`}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-overlay text-[10px] font-medium transition-colors",
              active
                ? "bg-primary/10 text-primary"
                : "text-foreground-secondary hover:bg-glass-fill-elevated hover:text-foreground",
            )}
          >
            <Icon size={18} strokeWidth={1.8} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
