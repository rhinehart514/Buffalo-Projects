"use client";

import { AnimatePresence, m } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { Button, ButtonLink } from "@/components/ui/Button";
import {
  FilePlus2,
  FolderOpen,
  Home,
  LogOut,
  Settings,
  UserRound,
  type LucideIcon,
} from "@/icons";
import { ANIMATIONS } from "@/lib/animations";
import { getIdToken } from "@/lib/getIdToken";
import { profilePrivacyResponseSchema } from "@/lib/profilePrivacyResponse";
import {
  BUILDER_CHANGED_EVENT,
  PROJECTS_CHANGED_EVENT,
} from "@/lib/projectEvents";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { Builder, Project } from "@/types/domain";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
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
  const matchHref = href.split(/[?#]/u)[0] || href;
  if (exact) {
    return pathname === matchHref;
  }
  return pathname === matchHref || pathname.startsWith(`${matchHref}/`);
}

type ProfileNavigation =
  | { status: "loading"; href: "/app/settings#profile" }
  | { status: "absent"; href: "/app/settings#profile" }
  | { status: "error"; href: "/app/settings#profile" }
  | { status: "ready"; href: string };

const PROFILE_SETTINGS_NAVIGATION = {
  loading: { status: "loading", href: "/app/settings#profile" },
  absent: { status: "absent", href: "/app/settings#profile" },
  error: { status: "error", href: "/app/settings#profile" },
} as const satisfies Record<"loading" | "absent" | "error", ProfileNavigation>;

function readyProfileNavigation(
  builder: Builder,
  shareToken?: string,
): ProfileNavigation {
  if (!builder.handle) {
    return PROFILE_SETTINGS_NAVIGATION.absent;
  }
  if (builder.privacy === "public") {
    return { status: "ready", href: `/b/${builder.handle}` };
  }
  if (builder.privacy === "link" && shareToken) {
    return {
      status: "ready",
      href: `/b/${builder.handle}?token=${encodeURIComponent(shareToken)}`,
    };
  }
  if (builder.privacy === "link") {
    return PROFILE_SETTINGS_NAVIGATION.error;
  }
  return { status: "ready", href: "/app/profile-preview" };
}

// Operator-shell section label — one consistent eyebrow over every nav
// group so the rail reads as grouped sections (Vapi BUILD/TEST/OBSERVE
// lineage), not three differently-styled clusters.
function NavSectionLabel({
  children,
  action,
}: {
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-2 flex items-center justify-between px-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
        {children}
      </p>
      {action}
    </div>
  );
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

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        // Calm chrome: only background/border/color transition, 150ms, no
        // scale/translate. Blue is the single rationed signal — it marks the
        // selected route via the indicator bar and ink, never a filled tab.
        "bp-hover-control group relative flex min-h-10 items-center gap-4 rounded-control px-6 text-sm font-medium",
        "focus-visible:border-success focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-success/35 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        active
          ? "bg-muted text-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-control before:bg-success"
          : "text-foreground-secondary hover:bg-muted hover:text-foreground",
      )}
      onClick={onClick}
    >
      <Icon
        size={16}
        strokeWidth={1.8}
        className={cn("shrink-0", active && "text-success")}
      />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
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
  // Single source of truth for the sublabel: lifecycle (Draft / Published),
  // then optional stage. Avoids the previous "Link · Project workspace"
  // pattern where the visibility chip read like a stage word and the
  // fallback ("Project workspace") was internal jargon.
  const lifecycle = project.privacy === "public" ? "Published" : "Draft";
  const sublabel = project.stage
    ? `${lifecycle} · ${project.stage}`
    : lifecycle;

  return (
    <Link
      href={projectHref(project)}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={cn(
        // Same neutral-ink + rationed-blue active language as NavLink: a thin
        // blue indicator bar marks the selected project, calm 150ms color
        // motion only, the one blue focus ring.
        "bp-hover-control relative block rounded-control px-6 py-6",
        "focus-visible:border-success focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-success/35 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        active
          ? "bg-muted text-foreground before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-control before:bg-success"
          : "text-foreground-secondary hover:bg-muted hover:text-foreground",
      )}
    >
      <span className="block truncate text-sm font-medium">
        {project.title || "Untitled project"}
      </span>
      <span className="mt-2 block truncate text-[11px] text-foreground-secondary">
        {sublabel}
      </span>
    </Link>
  );
}

function useSidebarData() {
  const user = useAuthStore((state) => state.user);
  const [builder, setBuilder] = useState<Builder | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [profileNavigation, setProfileNavigation] = useState<ProfileNavigation>(
    PROFILE_SETTINGS_NAVIGATION.loading,
  );
  // Bumped by PROJECTS_CHANGED_EVENT so lifecycle badges (Draft/Published)
  // refresh right after a publish instead of going stale until reload.
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    const onProjectsChanged = () => setRefreshTick((tick) => tick + 1);
    const onBuilderChanged = () => setRefreshTick((tick) => tick + 1);
    window.addEventListener(PROJECTS_CHANGED_EVENT, onProjectsChanged);
    window.addEventListener(BUILDER_CHANGED_EVENT, onBuilderChanged);
    return () => {
      window.removeEventListener(PROJECTS_CHANGED_EVENT, onProjectsChanged);
      window.removeEventListener(BUILDER_CHANGED_EVENT, onBuilderChanged);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    if (!user) {
      setBuilder(null);
      setProjects([]);
      setProfileNavigation(PROFILE_SETTINGS_NAVIGATION.absent);
      setLoaded(true);
      return;
    }

    setProfileNavigation(PROFILE_SETTINGS_NAVIGATION.loading);

    void (async () => {
      try {
        const token = await getIdToken();
        if (cancelled) {
          return;
        }
        if (!token) {
          setBuilder(null);
          setProjects([]);
          setProfileNavigation(PROFILE_SETTINGS_NAVIGATION.error);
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
          if (!data.builder) {
            setProfileNavigation(PROFILE_SETTINGS_NAVIGATION.absent);
          } else if (data.builder.privacy === "link") {
            const privacyResponse = await fetch("/api/builder/me/privacy", {
              headers,
            }).catch(() => null);
            if (!cancelled && privacyResponse?.ok) {
              const publication = profilePrivacyResponseSchema.safeParse(
                await privacyResponse.json(),
              );
              setProfileNavigation(
                publication.success &&
                  publication.data.privacy === "link" &&
                  publication.data.shareToken
                  ? readyProfileNavigation(
                      data.builder,
                      publication.data.shareToken,
                    )
                  : PROFILE_SETTINGS_NAVIGATION.error,
              );
            } else if (!cancelled) {
              setProfileNavigation(PROFILE_SETTINGS_NAVIGATION.error);
            }
          } else {
            setProfileNavigation(readyProfileNavigation(data.builder));
          }
        } else if (!cancelled) {
          setBuilder(null);
          setProfileNavigation(PROFILE_SETTINGS_NAVIGATION.error);
        }

        if (!cancelled && projectsRes?.ok) {
          const data = (await projectsRes.json()) as { projects: Project[] };
          setProjects(data.projects ?? []);
        }
      } catch {
        if (!cancelled) {
          setBuilder(null);
          setProjects([]);
          setProfileNavigation(PROFILE_SETTINGS_NAVIGATION.error);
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
  }, [user, refreshTick]);

  const recentProjects = useMemo(
    () =>
      [...projects]
        .sort((a, b) => dateToTime(b.lastActiveAt) - dateToTime(a.lastActiveAt))
        .slice(0, 5),
    [projects],
  );

  return { builder, recentProjects, loaded, profileNavigation };
}

type SidebarData = ReturnType<typeof useSidebarData>;

function AccountFooter({
  profileNavigation,
  avatarUrl,
  builderName,
  builderEmail,
}: {
  profileNavigation: ProfileNavigation;
  avatarUrl?: string | null;
  builderName?: string | null;
  builderEmail?: string | null;
}) {
  const user = useAuthStore((state) => state.user);
  const signOut = useAuthStore((state) => state.signOut);
  const [open, setOpen] = useState(false);
  const initial = (builderName || builderEmail || user?.email || "U")
    .charAt(0)
    .toUpperCase();
  // LinkedIn sign-in uses a custom-token flow that doesn't populate Firebase's
  // photoURL, so the LinkedIn picture is stored on builder.avatarUrl. Prefer it,
  // then any provider photoURL, then the initial fallback.
  const avatarSrc = avatarUrl || user?.photoURL || null;
  const profileLabel =
    profileNavigation.status === "absent"
      ? "Set up Profile"
      : profileNavigation.status === "error"
        ? "Profile unavailable"
        : profileNavigation.status === "loading"
          ? "Loading Profile…"
          : "View your Profile";

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch {
      toast.error("Couldn't sign out. Try again.");
    }
  };

  return (
    <div className="relative">
      <Button
        type="button"
        variant="ghost"
        size="md"
        onClick={() => setOpen((value) => !value)}
        aria-label="Account menu"
        aria-expanded={open}
        className="h-auto w-full justify-start gap-4 px-6 py-6 text-left hover:bg-muted"
      >
        <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-control bg-muted text-xs font-semibold text-foreground ring-1 ring-inset ring-border">
          {avatarSrc ? (
            <Image
              src={avatarSrc}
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
            {builderName || builderEmail?.split("@")[0] || "Builder"}
          </span>
          {(builderEmail || user?.email) && (
            <span className="block truncate text-xs text-foreground-secondary">
              {builderEmail || user?.email}
            </span>
          )}
        </span>
      </Button>

      <AnimatePresence>
        {open && (
          <>
            <Button
              type="button"
              variant="ghost"
              size="md"
              aria-label="Close account menu"
              className="fixed inset-0 z-40 h-auto w-auto cursor-default rounded-control bg-transparent p-0 hover:bg-transparent"
              onClick={() => setOpen(false)}
            />
            <m.div
              initial={{ opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={ANIMATIONS.transition.micro}
              className="absolute bottom-full left-0 z-50 mb-2 w-full rounded-control border border-border bg-card p-6 shadow-sm"
            >
              <ButtonLink
                render={
                  <Link
                    href={profileNavigation.href}
                    onClick={() => setOpen(false)}
                  />
                }
                variant="ghost"
                size="sm"
                className="w-full justify-start px-6 text-sm text-foreground-secondary hover:bg-muted hover:text-foreground"
              >
                <UserRound size={16} strokeWidth={1.8} aria-hidden />
                {profileLabel}
              </ButtonLink>
              <ButtonLink
                render={
                  <Link href="/app/settings" onClick={() => setOpen(false)} />
                }
                variant="ghost"
                size="sm"
                className="w-full justify-start px-6 text-sm text-foreground-secondary hover:bg-muted hover:text-foreground"
              >
                <Settings size={16} strokeWidth={1.8} aria-hidden />
                Settings
              </ButtonLink>
              <ButtonLink
                render={<Link href="/manage" onClick={() => setOpen(false)} />}
                variant="ghost"
                size="sm"
                className="w-full justify-start px-6 text-sm text-foreground-secondary hover:bg-muted hover:text-foreground"
              >
                <FolderOpen size={16} strokeWidth={1.8} aria-hidden />
                Manage resources
              </ButtonLink>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setOpen(false);
                  void handleSignOut();
                }}
                className="w-full justify-start px-6 text-sm text-foreground-secondary hover:bg-muted hover:text-foreground"
              >
                <LogOut size={16} strokeWidth={1.8} aria-hidden />
                Sign out
              </Button>
            </m.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

export function SidebarDock({ data }: { data: SidebarData }) {
  const pathname = usePathname();
  const { builder, recentProjects, loaded, profileNavigation } = data;

  return (
    <m.aside
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={ANIMATIONS.enter.transition}
      aria-label="Product navigation"
      className={cn(
        // Flat Surface-family chrome: persistent full-height left rail, depth
        // from the hairline right border only, with no elevation shadow.
        "fixed inset-y-0 left-0 z-40 hidden w-72 flex-col md:flex",
        "border-r border-border bg-background",
      )}
    >
      <div className="flex min-h-0 flex-1 flex-col p-6">
        <Link
          href="/app"
          aria-label="Buffalo Projects"
          data-brand-link
          className="bp-hover-control flex min-h-12 items-center gap-4 rounded-control px-6 hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-success/35 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <BuffaloProjectsMark className="size-8" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-foreground">
              Buffalo Projects
            </span>
            <span className="block truncate text-xs text-foreground-secondary">
              Your workspace
            </span>
          </span>
        </Link>

        <nav className="mt-6 flex flex-col gap-6" aria-label="Workspace">
          <div>
            <NavSectionLabel>Workspace</NavSectionLabel>
            <div className="flex flex-col gap-2">
              <NavLink
                item={{ href: "/app", label: "Home", icon: Home, exact: true }}
                active={isActive(pathname, "/app", true)}
              />
            </div>
          </div>

          <div>
            <NavSectionLabel
              action={
                <Link
                  href="/app/projects/new"
                  aria-label="New project"
                  className="bp-hover-control rounded-control p-6 text-foreground-secondary hover:bg-muted hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-success/35 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  <FilePlus2 size={15} strokeWidth={1.8} />
                </Link>
              }
            >
              Projects
            </NavSectionLabel>
            <div className="flex flex-col gap-2">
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
                  className="bp-hover-surface block rounded-control border border-dashed border-border px-6 py-6 text-sm text-foreground-secondary hover:border-border-hover hover:bg-muted/45 hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-success/35 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  Add your first project
                </Link>
              )}
            </div>
          </div>
        </nav>

        {/* View page + Settings live in the account menu (click the profile
            below), so the rail does not repeat them as standalone links. */}
        <div className="mt-auto pt-6">
          <AccountFooter
            profileNavigation={profileNavigation}
            avatarUrl={builder?.avatarUrl}
            builderName={builder?.name}
            builderEmail={builder?.email}
          />
        </div>
      </div>
    </m.aside>
  );
}

export function MobileCommandBar({ data }: { data: SidebarData }) {
  const pathname = usePathname();
  const { recentProjects, profileNavigation } = data;
  const currentProject = recentProjects[0];
  const items: NavItem[] = [
    { href: "/app", label: "Home", icon: Home, exact: true },
    {
      href: currentProject ? projectHref(currentProject) : "/app/projects/new",
      label: currentProject ? "Project" : "New",
      icon: currentProject ? FolderOpen : FilePlus2,
      exact: true,
    },
    {
      href: profileNavigation.href,
      label: "Profile",
      icon: UserRound,
      exact: true,
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className={cn(
        // This bar is the lowest fixed element on mobile, so it owns the
        // home-indicator clearance via the safe-area inset (the action dock
        // above no longer carries it). 56px total height (min-h-12 + p-6) is
        // load-bearing for the dock's bottom-20 offset.
        "fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 grid grid-cols-3 gap-2 rounded-control p-6 md:hidden",
        "border border-border bg-card/95 shadow-sm",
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
              // Rationed-blue active language: selected tab tints ink + icon
              // blue (success token) over a quiet muted fill, never a filled
              // blue tab. Calm 150ms color motion, the one blue focus ring.
              "flex min-h-12 flex-col items-center justify-center gap-0 rounded-control text-[10px] font-medium",
              "transition-[background-color,color] duration-150",
              "focus-visible:border-success focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-success/35 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              active
                ? "bg-muted text-success"
                : "text-foreground-secondary hover:bg-muted hover:text-foreground",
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

export function AuthenticatedNavigation() {
  const data = useSidebarData();

  return (
    <>
      <SidebarDock data={data} />
      <MobileCommandBar data={data} />
    </>
  );
}
