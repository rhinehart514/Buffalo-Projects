"use client";

import {
  Github,
  Layers,
  Plus,
  Settings,
  ShieldCheck,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import { PixelDuskCover } from "./PixelDuskCover";

import { getIdToken } from "@/lib/getIdToken";
import { PROJECTS_CHANGED_EVENT } from "@/lib/projectEvents";
import type { Builder, Project } from "@/types/domain";

// ─── Workspace theme ──────────────────────────────────────────────────
// Scoped token overrides — the same mechanism globals.css uses for
// [data-profile-theme="indigo"]. Every bg-card / border-border / text-*
// utility inside the workspace inherits this blue-navy dusk cast, so the whole
// interior reads as one cinematic surface without hex literals in the markup.
// Exported so any workspace surface can match the loading/error chrome.
export const WORKSPACE_THEME = {
  "--background": "221 44% 9%", // center canvas — deep lifted indigo
  "--card": "221 40% 14%",
  "--surface": "221 39% 12%", // side rails — a clear step above the canvas
  "--surface-elevated": "220 37% 17%", // composer / cards / selected
  "--muted": "221 33% 19%",
  "--secondary": "221 33% 19%",
  "--accent": "220 34% 22%",
  "--border": "214 60% 80% / 0.10",
  "--border-hover": "214 48% 74% / 0.24",
  "--foreground": "208 36% 97%",
  "--foreground-secondary": "214 24% 70%",
  "--foreground-tertiary": "215 17% 52%",
  "--input": "221 34% 15%",
} as CSSProperties;

// Light builder + project fetch for the rail/list chrome. Mirrors the prior
// SidebarDock fetch (the page-level data hooks stay independent), and refreshes
// the project list on a publish so Draft/Published badges don't go stale.
function useWorkspaceNav() {
  const [builder, setBuilder] = useState<Builder | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const onChanged = () => setTick((t) => t + 1);
    window.addEventListener(PROJECTS_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(PROJECTS_CHANGED_EVENT, onChanged);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const token = await getIdToken();
        if (!token || cancelled) {
          return;
        }
        const headers = { Authorization: `Bearer ${token}` };
        const [bRes, pRes] = await Promise.all([
          fetch("/api/builder", { headers }).catch(() => null),
          fetch("/api/builder/projects", { headers }).catch(() => null),
        ]);
        if (!cancelled && bRes?.ok) {
          const data = (await bRes.json()) as { builder: Builder | null };
          setBuilder(data.builder);
        }
        if (!cancelled && pRes?.ok) {
          const data = (await pRes.json()) as { projects: Project[] };
          setProjects(data.projects ?? []);
        }
      } catch {
        // A failed nav fetch simply leaves the chrome sparse — never fatal.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tick]);

  return { builder, projects };
}

function RailItem({
  icon: Icon,
  label,
  href,
  active,
}: {
  icon: LucideIcon;
  label: string;
  href: string;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={[
        "group flex w-full flex-col items-center gap-1.5 rounded-control px-1 py-2 transition-colors",
        active
          ? "bg-muted text-foreground"
          : "text-foreground-tertiary hover:bg-muted/60 hover:text-foreground-secondary",
      ].join(" ")}
    >
      <Icon
        size={18}
        strokeWidth={1.8}
        className={active ? "text-success" : ""}
      />
      <span className="text-[9.5px] font-medium leading-none tracking-tight">
        {label}
      </span>
    </Link>
  );
}

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { builder, projects } = useWorkspaceNav();

  const orderedProjects = useMemo(
    () => [...projects].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [projects],
  );
  const activeProjectId = useMemo(
    () => projects.find((p) => pathname === `/app/${p.id}`)?.id ?? null,
    [projects, pathname],
  );

  const onProjectsPane = pathname === "/app" || activeProjectId !== null;
  const onSettings = pathname.startsWith("/app/settings");

  return (
    <div
      style={WORKSPACE_THEME}
      className="relative flex h-dvh overflow-hidden bg-background text-foreground"
    >
      {/* Ambient dusk wash — a faint warm horizon high over the canvas so the
          whole workspace reads as one cinematic dusk scene, not flat chrome. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(180deg, rgba(34,48,92,0.32) 0%, transparent 32%, rgba(4,7,16,0.42) 100%), radial-gradient(130% 90% at 82% -12%, rgba(236,142,92,0.18), transparent 46%), radial-gradient(95% 75% at 8% 0%, rgba(70,100,196,0.16), transparent 52%)",
        }}
      />

      {/* ── Region 1 — icon rail (persistent) ── */}
      <nav className="relative z-10 flex w-[78px] shrink-0 flex-col border-r border-border bg-surface">
        <Link
          href="/app"
          aria-label="Buffalo Projects"
          className="flex flex-col items-center gap-1 px-2 pb-3 pt-4 text-center"
        >
          <span className="grid size-8 place-items-center rounded-control bg-success/15 text-success ring-1 ring-inset ring-success/30">
            <Layers size={16} strokeWidth={2} />
          </span>
          <span className="text-[9px] font-semibold leading-tight text-foreground-secondary">
            Buffalo
            <br />
            Projects
          </span>
        </Link>
        <div className="flex flex-col gap-1 px-2.5 pt-1">
          <RailItem
            icon={Layers}
            label="Projects"
            href="/app"
            active={onProjectsPane}
          />
          <RailItem icon={Wrench} label="Work log" href="/app" />
          <RailItem
            icon={Github}
            label="Sources"
            href="/app/settings#sources"
          />
          <RailItem icon={ShieldCheck} label="Vouches" href="/app/settings" />
          <RailItem
            icon={Settings}
            label="Settings"
            href="/app/settings"
            active={onSettings}
          />
        </div>
        <div className="mt-auto flex flex-col items-center gap-1 px-2 pb-4 pt-3">
          {builder?.avatarUrl ? (
            <img
              src={builder.avatarUrl}
              alt=""
              className="size-8 rounded-full object-cover ring-1 ring-inset ring-border"
            />
          ) : (
            <span className="grid size-8 place-items-center rounded-full bg-muted text-[12px] font-semibold text-foreground-secondary">
              {(builder?.name ?? "B").charAt(0).toUpperCase()}
            </span>
          )}
          <span className="max-w-full truncate text-[9px] font-medium text-foreground-tertiary">
            {builder?.name?.split(" ")[0] ?? "Builder"}
          </span>
        </div>
      </nav>

      {/* ── Region 2 — project list (persistent on project panes) ── */}
      {onProjectsPane ? (
        <aside className="relative z-10 hidden w-[244px] shrink-0 flex-col border-r border-border bg-surface lg:flex">
          <div className="flex items-center justify-between px-4 pb-2 pt-4">
            <h2 className="text-[13px] font-semibold text-foreground">
              Projects
            </h2>
            <Link
              href="/app/projects/new"
              aria-label="New project"
              className="grid size-6 place-items-center rounded-control text-foreground-tertiary transition-colors hover:bg-muted hover:text-foreground"
            >
              <Plus size={15} strokeWidth={2} />
            </Link>
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-2.5 pb-4">
            {orderedProjects.map((p) => {
              const active = p.id === activeProjectId;
              const sub =
                p.privacy === "public"
                  ? "Published"
                  : p.privacy === "link"
                    ? "Unlisted"
                    : "Draft";
              return (
                <div key={p.id}>
                  <Link
                    href={`/app/${p.id}`}
                    aria-current={active ? "page" : undefined}
                    className={[
                      "relative flex items-center gap-2.5 rounded-card px-2 py-2 transition-colors",
                      active
                        ? "bg-muted before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-success"
                        : "hover:bg-muted/50",
                    ].join(" ")}
                  >
                    <span className="size-10 shrink-0 overflow-hidden rounded-md ring-1 ring-inset ring-border">
                      <PixelDuskCover seed={p.id} resolution={40} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-medium text-foreground">
                        {p.title || "Untitled"}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-foreground-tertiary">
                        <span
                          className={[
                            "size-1.5 rounded-full",
                            p.privacy === "public"
                              ? "bg-success"
                              : "bg-foreground/25",
                          ].join(" ")}
                        />
                        {sub}
                      </span>
                    </span>
                  </Link>
                  {active ? (
                    <button
                      type="button"
                      onClick={() =>
                        window.dispatchEvent(
                          new CustomEvent("bp:focus-composer"),
                        )
                      }
                      className="mb-1 ml-[3.25rem] flex items-center gap-1 text-[10.5px] font-medium text-success/80 transition-colors hover:text-success"
                    >
                      <Plus size={11} strokeWidth={2.4} />
                      Add to record
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </aside>
      ) : null}

      {/* ── Content slot — pages render here; template.tsx animates it ── */}
      <main
        id="main-content"
        className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden"
      >
        {children}
      </main>
    </div>
  );
}
