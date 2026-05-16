"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { m } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Clipboard,
  Github,
  Globe,
  Instagram,
  Link2,
  Lock,
  Mail,
  MapPin,
  Newspaper,
  RotateCcw,
  Store,
  Webhook,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { useSourcesData } from "./hooks/useSourcesData";

import {
  Button,
  PageHeader,
  PageShell,
  Skeleton,
  Surface,
  Switch as ToggleSwitch,
} from "@/components/ui-next";
import { useAuthStore } from "@/stores/authStore";
import type { Project } from "@/types/accelerator";
import { logger } from "@/utils/logger";

// ─── Types ───────────────────────────────────────────────────────────

type SourceKey =
  | "github"
  | "url"
  | "resend"
  | "badge"
  | "square"
  | "instagram"
  | "substack"
  | "gbp";

type EvidenceSourceSummary = {
  provider: "square" | "instagram" | "substack" | "gbp";
  status: "connected" | "stale" | "disconnected" | "error";
  externalHandle?: string;
  lastSyncedAt?: string;
};

function sourceStatus(
  status?: EvidenceSourceSummary["status"],
): RowDef["status"] {
  if (status === "connected" || status === "stale") {
    return status;
  }
  return "disconnected";
}

interface RowDef {
  key: SourceKey;
  name: string;
  icon: LucideIcon;
  status: "connected" | "stale" | "disconnected" | "always-available";
  statusLabel: string;
  proofLabel: string;
  primaryAction: string;
}

type SourceHealthAction =
  | {
      type: "button";
      label: string;
      onClick: () => void;
      busy?: boolean;
    }
  | {
      type: "link";
      label: string;
      href: string;
    };

type PacketAttachKind = "live-url" | "github-repo";

// ─── Helpers ──────────────────────────────────────────────────────────

const ACTION_TIMEOUT_MS = 15000;

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = ACTION_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

function formatRelativeShort(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const sec = Math.max(0, Math.floor(diffMs / 1000));
  if (sec < 60) {
    return "just now";
  }
  const min = Math.floor(sec / 60);
  if (min < 60) {
    return `${min}m ago`;
  }
  const hr = Math.floor(min / 60);
  if (hr < 24) {
    return `${hr}h ago`;
  }
  const d = Math.floor(hr / 24);
  if (d < 30) {
    return `${d}d ago`;
  }
  const mo = Math.floor(d / 30);
  if (mo < 12) {
    return `${mo}mo ago`;
  }
  const y = Math.floor(d / 365);
  return `${y}y ago`;
}

function dateToTime(value: Date | string | undefined | null): number {
  if (!value) {
    return 0;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function sourceLabelsForProject(project: Project): string[] {
  const labels: string[] = [];
  if (project.githubRepoUrl || project.evidenceBindings?.githubRepo) {
    labels.push("GitHub");
  }
  if (project.projectUrl) {
    labels.push("Live URL");
  }
  if (project.evidenceBindings?.customUrls?.length) {
    labels.push(`${project.evidenceBindings.customUrls.length} extra link`);
  }
  if (project.evidenceBindings?.substackUrl) {
    labels.push("Substack");
  }
  if (project.evidenceBindings?.instagramHandle) {
    labels.push("Instagram");
  }
  if (project.evidenceBindings?.squareCatalogCategory) {
    labels.push("Square");
  }
  return labels;
}

function packetAttachAction({
  project,
  builderProjectUrl,
  builderGithubRepoUrl,
}: {
  project: Project;
  builderProjectUrl?: string;
  builderGithubRepoUrl?: string;
}): { kind: PacketAttachKind; label: string; source: string } | null {
  if (builderProjectUrl && !project.projectUrl) {
    return {
      kind: "live-url",
      label: "Attach live URL",
      source: builderProjectUrl,
    };
  }
  if (builderGithubRepoUrl && !project.githubRepoUrl) {
    return {
      kind: "github-repo",
      label: "Attach repo",
      source: builderGithubRepoUrl,
    };
  }
  return null;
}

// ─── Status dot ──────────────────────────────────────────────────────

function StatusDot({
  state,
}: {
  state: "connected" | "stale" | "disconnected" | "always-available";
}) {
  const cls =
    state === "connected"
      ? "bg-success"
      : state === "stale"
        ? "bg-warning"
        : state === "always-available"
          ? "bg-primary"
          : "bg-foreground-secondary";
  return (
    <span
      role="img"
      aria-label={`status: ${state}`}
      className={`inline-block h-2 w-2 rounded-full ${cls}`}
    />
  );
}

// ─── Row ─────────────────────────────────────────────────────────────

function SourceRow({
  row,
  onAction,
  onManage,
  busy,
}: {
  row: RowDef;
  onAction?: () => void;
  onManage?: () => void;
  busy?: boolean;
}) {
  const Icon = row.icon;
  const isConnected = row.status === "connected" || row.status === "stale";
  return (
    <Surface
      as="div"
      role="listitem"
      variant="panel"
      radius="md"
      padding="sm"
      interactive
      className="flex items-center gap-4"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-input border border-glass-border bg-glass-fill-elevated">
        <Icon
          size={20}
          strokeWidth={1.5}
          className="text-foreground-secondary"
        />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold text-foreground font-[family-name:var(--font-geist)]">
          {row.name}
        </p>
        <p className="mt-0.5 truncate text-[12px] text-foreground-secondary">
          {row.statusLabel}
        </p>
        <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.12em] text-foreground-tertiary">
          {row.proofLabel}
        </p>
      </div>
      <StatusDot state={row.status} />
      {isConnected || row.status === "always-available" ? (
        <button
          type="button"
          onClick={onManage}
          disabled={busy}
          className="inline-flex h-10 items-center rounded-input px-4 text-[13px] font-medium text-foreground-secondary transition-colors hover:bg-glass-fill-elevated hover:text-foreground disabled:opacity-50"
        >
          Manage
        </button>
      ) : (
        <button
          type="button"
          onClick={onAction}
          disabled={busy}
          className="inline-flex h-10 items-center rounded-input bg-foreground px-4 text-[13px] font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {busy ? "Connecting..." : row.primaryAction}
        </button>
      )}
    </Surface>
  );
}

function SourceSection({
  title,
  description,
  count,
  children,
}: {
  title: string;
  description: string;
  count?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
          <p className="mt-1 max-w-[640px] text-[13px] leading-5 text-foreground-secondary">
            {description}
          </p>
        </div>
        {count ? (
          <span className="inline-flex h-7 shrink-0 items-center rounded-full border border-glass-border bg-glass-fill px-3 text-[11px] font-semibold text-foreground-secondary">
            {count}
          </span>
        ) : null}
      </div>
      <div role="list" className="space-y-3">
        {children}
      </div>
    </section>
  );
}

function SourceHealthPanel({
  coreConnectedCount,
  advancedConnectedCount,
  staleCount,
  nothingConnected,
  nextAction,
}: {
  coreConnectedCount: number;
  advancedConnectedCount: number;
  staleCount: number;
  nothingConnected: boolean;
  nextAction: SourceHealthAction;
}) {
  return (
    <Surface variant="raised" radius="xl" padding="lg">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-[16px] font-semibold text-foreground">
            Source health
          </h2>
          <p className="mt-1 max-w-[680px] text-sm leading-6 text-foreground-secondary">
            Sources feed the project queue first. Public project pages change
            only after review.
          </p>
        </div>
        {nextAction.type === "link" ? (
          <Button asChild size="sm">
            <Link href={nextAction.href}>{nextAction.label}</Link>
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            isLoading={nextAction.busy}
            onClick={nextAction.onClick}
          >
            {nextAction.label}
          </Button>
        )}
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <SourceHealthTile
          label="Core evidence"
          value={`${coreConnectedCount}/2`}
          detail={
            coreConnectedCount === 2
              ? "GitHub and live URL are ready."
              : "Prioritize GitHub and a live artifact."
          }
          state={coreConnectedCount > 0 ? "connected" : "disconnected"}
        />
        <SourceHealthTile
          label="Advanced pilots"
          value={`${advancedConnectedCount}/4`}
          detail={
            advancedConnectedCount > 0
              ? "Extra sources can strengthen niche projects."
              : "Optional until the core project is working."
          }
          state={advancedConnectedCount > 0 ? "connected" : "disconnected"}
        />
        <SourceHealthTile
          label="Freshness"
          value={staleCount > 0 ? `${staleCount} stale` : "Current"}
          detail={
            staleCount > 0
              ? "Reconnect stale sources before relying on them."
              : nothingConnected
                ? "No source has synced yet."
                : "Connected sources are ready to review."
          }
          state={staleCount > 0 ? "stale" : "connected"}
        />
      </div>
    </Surface>
  );
}

function SourceHealthTile({
  label,
  value,
  detail,
  state,
}: {
  label: string;
  value: string;
  detail: string;
  state: "connected" | "stale" | "disconnected";
}) {
  return (
    <div className="rounded-overlay border border-glass-border bg-glass-fill px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground-muted">
          {label}
        </p>
        <StatusDot state={state} />
      </div>
      <p className="mt-3 text-[24px] font-semibold leading-none text-foreground tabular-nums">
        {value}
      </p>
      <p className="mt-2 text-xs leading-5 text-foreground-secondary">
        {detail}
      </p>
    </div>
  );
}

function PacketBindingsPanel({
  projects,
  builderProjectUrl,
  builderGithubRepoUrl,
  attachingKey,
  onAttachSource,
}: {
  projects: Project[];
  builderProjectUrl?: string;
  builderGithubRepoUrl?: string;
  attachingKey: string | null;
  onAttachSource: (project: Project, kind: PacketAttachKind) => void;
}) {
  const sourceRows = [...projects]
    .map((project) => ({
      project,
      labels: sourceLabelsForProject(project),
    }))
    .sort((a, b) => {
      const sourceDelta = b.labels.length - a.labels.length;
      if (sourceDelta !== 0) {
        return sourceDelta;
      }
      return (
        dateToTime(b.project.lastActiveAt) - dateToTime(a.project.lastActiveAt)
      );
    });
  const boundRows = sourceRows.filter((row) => row.labels.length > 0);
  const unboundRows = sourceRows.filter((row) => row.labels.length === 0);
  const unboundCount = sourceRows.length - boundRows.length;
  const visibleBoundRows = boundRows.slice(0, unboundRows.length > 0 ? 2 : 3);
  const visibleRows =
    boundRows.length > 0
      ? [
          ...visibleBoundRows,
          ...unboundRows.slice(0, Math.max(0, 3 - visibleBoundRows.length)),
        ]
      : sourceRows.slice(0, 3);

  return (
    <Surface variant="panel" radius="xl" padding="lg">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-[16px] font-semibold text-foreground">
            Packet bindings
          </h2>
          <p className="mt-1 max-w-[680px] text-sm leading-6 text-foreground-secondary">
            Connected sources create leverage when they attach to one project
            packet.
          </p>
        </div>
        <Button asChild variant="secondary" size="sm">
          <Link href="/app/projects/new">Import or add project</Link>
        </Button>
      </div>

      {projects.length === 0 ? (
        <div className="mt-5 rounded-panel border border-dashed border-glass-border bg-glass-fill p-5">
          <p className="text-sm font-semibold text-foreground">
            No packets yet.
          </p>
          <p className="mt-1 text-sm leading-6 text-foreground-secondary">
            Add one project, then bind a repo, live URL, or source link so
            Buffalo has a project to compile.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {visibleRows.map(({ project, labels }) => {
            const attachAction = packetAttachAction({
              project,
              builderProjectUrl,
              builderGithubRepoUrl,
            });
            const attachKey = attachAction
              ? `${project.id}:${attachAction.kind}`
              : null;
            return (
              <div
                key={project.id}
                className="rounded-panel border border-glass-border bg-glass-fill px-4 py-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {project.title}
                    </p>
                    <p className="mt-1 text-xs text-foreground-secondary">
                      Updated{" "}
                      {formatRelativeShort(
                        new Date(project.lastActiveAt ?? project.createdAt),
                      )}
                    </p>
                  </div>
                  <Link
                    href={`/app/projects/${project.id}/${labels.length > 0 ? "project" : "build"}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-foreground transition-colors hover:text-foreground-secondary"
                  >
                    {labels.length > 0 ? "Review project" : "Attach manually"}
                    <ArrowUpRight size={13} strokeWidth={1.7} />
                  </Link>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {labels.length > 0 ? (
                    labels.map((label) => (
                      <span
                        key={label}
                        className="rounded-full border border-glass-border bg-background/70 px-2 py-1 text-[11px] font-medium text-foreground-secondary"
                      >
                        {label}
                      </span>
                    ))
                  ) : (
                    <span className="rounded-full border border-warning/30 bg-warning/10 px-2 py-1 text-[11px] font-medium text-warning">
                      No packet source
                    </span>
                  )}
                </div>
                {attachAction ? (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-overlay border border-glass-border bg-background/60 px-3 py-2.5">
                    <p className="min-w-0 flex-1 truncate text-xs text-foreground-secondary">
                      Ready source: {attachAction.source}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      isLoading={attachingKey === attachKey}
                      onClick={() => onAttachSource(project, attachAction.kind)}
                    >
                      {attachAction.label}
                    </Button>
                  </div>
                ) : null}
              </div>
            );
          })}
          {unboundCount > 0 && boundRows.length > 0 ? (
            <p className="text-xs leading-5 text-foreground-secondary">
              {unboundCount} packet{unboundCount === 1 ? "" : "s"} still need a
              source binding.
            </p>
          ) : null}
        </div>
      )}
    </Surface>
  );
}

// ─── Right-side drawer ───────────────────────────────────────────────

function SideDrawer({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) {
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) {
    return null;
  }
  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => !next && onClose()}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay asChild>
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-background/70"
          />
        </DialogPrimitive.Overlay>
        <DialogPrimitive.Content asChild>
          <m.aside
            initial={{ x: 480, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="fixed right-0 top-0 z-50 flex h-full w-full max-w-[480px] flex-col border-l border-glass-border-strong bg-glass-fill-strong p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between gap-4">
              <DialogPrimitive.Title className="text-[18px] font-semibold text-foreground">
                {title}
              </DialogPrimitive.Title>
              <DialogPrimitive.Close asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Close drawer"
                >
                  <X size={18} strokeWidth={1.5} />
                </Button>
              </DialogPrimitive.Close>
            </div>
            <div className="flex-1 overflow-y-auto pr-1">{children}</div>
          </m.aside>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

// ─── Switch (re-used inline) ─────────────────────────────────────────

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return <ToggleSwitch checked={checked} onChange={onChange} label={label} />;
}

// ─── Main ────────────────────────────────────────────────────────────

export function SourcesScreen() {
  const { viewState, builder, projects, errorMessage, refetch } =
    useSourcesData();
  const { user, loading: authLoading } = useAuthStore();
  const router = useRouter();
  const [connecting, setConnecting] = useState<string | null>(null);
  const [openDrawer, setOpenDrawer] = useState<SourceKey | null>(null);
  const [attachingKey, setAttachingKey] = useState<string | null>(null);
  const singleSyncedRepo =
    builder?.githubSyncRepos?.length === 1
      ? builder.githubSyncRepos[0]
      : undefined;
  const attachableGitHubRepo = builder?.githubRepoUrl ?? singleSyncedRepo;

  // GitHub Manage state
  const [autoLog, setAutoLog] = useState(true);

  interface GitHubRepoRow {
    id: number;
    name: string;
    full_name: string;
    html_url: string;
    language: string | null;
    private: boolean;
    pushed_at: string;
    alreadyImported: boolean;
  }
  const [repos, setRepos] = useState<GitHubRepoRow[]>([]);
  const [reposLoading, setReposLoading] = useState(false);
  const [reposError, setReposError] = useState<
    null | "disconnected" | "rate_limited" | "error"
  >(null);
  const [reposLoadNonce, setReposLoadNonce] = useState(0);
  const [syncSelected, setSyncSelected] = useState<Set<string>>(new Set());
  const [syncSavedAt, setSyncSavedAt] = useState<number | null>(null);
  const [webhookDeliveries, setWebhookDeliveries] = useState<
    Array<{
      id: string;
      repository: string | null;
      receivedAt: string | null;
      processedStatus: "ok" | "skipped" | "failed" | null;
      processError: string | null;
      createdWorkEntryCount: number;
    }>
  >([]);
  const [sources, setSources] = useState<EvidenceSourceSummary[]>([]);
  const [substackFeedUrl, setSubstackFeedUrl] = useState("");

  // URL Monitor
  const [urlInput, setUrlInput] = useState("");
  const [checkFrequency, setCheckFrequency] = useState<"1h" | "6h" | "24h">(
    "6h",
  );

  // Resend toggles
  const [weeklyDigest, setWeeklyDigest] = useState(true);
  const [notificationEmails, setNotificationEmails] = useState(true);

  useEffect(() => {
    if (builder?.projectUrl) {
      setUrlInput(builder.projectUrl);
    }
    if (builder?.githubSyncRepos) {
      setSyncSelected(new Set(builder.githubSyncRepos));
    }
    setAutoLog(builder?.githubAutoLog ?? true);
  }, [builder]);

  useEffect(() => {
    if (!user) {
      return;
    }
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          return;
        }
        const token = await currentUser.getIdToken();
        const res = await fetchWithTimeout("/api/builder/me/notifications", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          return;
        }
        const data = (await res.json()) as {
          preferences?: {
            email?: {
              weeklyDigest?: boolean;
              vouchRequests?: boolean;
              viewNotifications?: boolean;
            };
          };
        };
        setWeeklyDigest(data.preferences?.email?.weeklyDigest ?? true);
        setNotificationEmails(
          (data.preferences?.email?.vouchRequests ?? true) ||
            (data.preferences?.email?.viewNotifications ?? true),
        );
      } catch (err) {
        logger.error("Failed to load notification preferences", err);
      }
    })();
  }, [user]);

  useEffect(() => {
    if (!user) {
      return;
    }
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          return;
        }
        const token = await currentUser.getIdToken();
        const res = await fetchWithTimeout("/api/evidence/sources", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          return;
        }
        const data = (await res.json()) as {
          sources?: EvidenceSourceSummary[];
        };
        setSources(data.sources ?? []);
      } catch (err) {
        logger.error("Failed to load evidence sources", err);
      }
    })();
  }, [user]);

  // Fetch live repos when GitHub drawer opens
  useEffect(() => {
    if (openDrawer !== "github" || !builder?.githubUsername) {
      return;
    }
    let cancelled = false;
    setReposLoading(true);
    setReposError(null);
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          return;
        }
        const token = await currentUser.getIdToken();
        const res = await fetchWithTimeout("/api/github/repos", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          if (!cancelled) {
            setReposError("error");
          }
          return;
        }
        const data = (await res.json()) as {
          ok: boolean;
          repos?: GitHubRepoRow[];
          error?: string;
          code?: string;
        };
        if (cancelled) {
          return;
        }
        if (data.ok === false) {
          if (data.code === "RECONNECT_GITHUB") {
            setReposError("disconnected");
          } else if (data.error === "rate_limited") {
            setReposError("rate_limited");
          } else {
            setReposError("error");
          }
          return;
        }
        setRepos(data.repos ?? []);
      } catch (err) {
        logger.error("Failed to load GitHub repos", err);
        if (!cancelled) {
          setReposError("error");
        }
      } finally {
        if (!cancelled) {
          setReposLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [openDrawer, builder?.githubUsername, reposLoadNonce]);

  useEffect(() => {
    if (openDrawer !== "github" || !builder?.githubUsername) {
      return;
    }
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          return;
        }
        const token = await currentUser.getIdToken();
        const res = await fetchWithTimeout("/api/github/webhook-deliveries", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          return;
        }
        const data = (await res.json()) as {
          deliveries?: typeof webhookDeliveries;
        };
        setWebhookDeliveries(data.deliveries ?? []);
      } catch (err) {
        logger.error("Failed to load GitHub webhook deliveries", err);
      }
    })();
  }, [openDrawer, builder?.githubUsername]);

  const toggleRepoSync = useCallback(
    (url: string) => {
      setSyncSelected((prev) => {
        const next = new Set(prev);
        if (next.has(url)) {
          next.delete(url);
        } else {
          next.add(url);
        }
        void persistSyncSelection(next);
        return next;
      });
    },
    // persistSyncSelection is defined below; ref'd inside setter callback only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const persistSyncSelection = useCallback(async (next: Set<string>) => {
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        return;
      }
      const token = await currentUser.getIdToken();
      const res = await fetchWithTimeout("/api/builder", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ githubSyncRepos: Array.from(next) }),
      });
      if (!res.ok) {
        toast.error("Couldn't save repo sync selection.");
        return;
      }
      setSyncSavedAt(Date.now());
    } catch (err) {
      logger.error("Failed to persist githubSyncRepos", err);
      toast.error("Couldn't save repo sync selection.");
    }
  }, []);

  const persistNotificationPreference = useCallback(
    async (patch: { weeklyDigest?: boolean; notificationEmails?: boolean }) => {
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          toast.error("Please sign in.");
          return false;
        }
        const token = await currentUser.getIdToken();
        const emailPatch: Record<string, boolean> = {};
        if (patch.weeklyDigest !== undefined) {
          emailPatch["weeklyDigest"] = patch.weeklyDigest;
        }
        if (patch.notificationEmails !== undefined) {
          emailPatch["vouchRequests"] = patch.notificationEmails;
          emailPatch["viewNotifications"] = patch.notificationEmails;
        }
        const res = await fetchWithTimeout("/api/builder/me/notifications", {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ email: emailPatch }),
        });
        if (!res.ok) {
          toast.error("Couldn't save email preference.");
          return false;
        }
        toast.success("Email preference updated.");
        return true;
      } catch (err) {
        logger.error("Failed to persist notification preferences", err);
        toast.error("Couldn't save email preference.");
        return false;
      }
    },
    [],
  );

  const persistAutoLog = useCallback(async (enabled: boolean) => {
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        toast.error("Please sign in.");
        return false;
      }
      const token = await currentUser.getIdToken();
      const res = await fetchWithTimeout("/api/builder", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ githubAutoLog: enabled }),
      });
      if (!res.ok) {
        toast.error("Couldn't save GitHub auto-log setting.");
        return false;
      }
      toast.success("GitHub auto-log setting updated.");
      return true;
    } catch (err) {
      logger.error("Failed to persist githubAutoLog", err);
      toast.error("Couldn't save GitHub auto-log setting.");
      return false;
    }
  }, []);

  const startOAuthSource = useCallback(
    (provider: "square" | "instagram" | "gbp") => {
      setConnecting(provider);
      void (async () => {
        try {
          const { getAuth } = await import("firebase/auth");
          const currentUser = getAuth().currentUser;
          if (!currentUser) {
            toast.error("Please sign in.");
            setConnecting(null);
            return;
          }
          const token = await currentUser.getIdToken();
          const res = await fetchWithTimeout(`/api/oauth/${provider}/start`, {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
          });
          if (!res.ok) {
            const err = (await res.json().catch(() => ({}))) as {
              error?: string;
            };
            toast.error(err.error ?? `Couldn't connect ${provider}.`);
            setConnecting(null);
            return;
          }
          const data = (await res.json()) as { url?: string };
          if (data.url) {
            window.location.href = data.url;
            return;
          }
          toast.error(`Couldn't connect ${provider}.`);
          setConnecting(null);
        } catch (err) {
          logger.error(`${provider} connect failed`, err);
          toast.error(`Couldn't connect ${provider}.`);
          setConnecting(null);
        }
      })();
    },
    [],
  );

  const connectSubstack = useCallback(async () => {
    if (!substackFeedUrl.trim()) {
      toast.error("Enter a Substack RSS feed URL.");
      return;
    }
    setConnecting("substack");
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        toast.error("Please sign in.");
        return;
      }
      const token = await currentUser.getIdToken();
      const res = await fetchWithTimeout("/api/evidence/substack/connect", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ feedUrl: substackFeedUrl.trim() }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(err.error ?? "Couldn't connect Substack.");
        return;
      }
      toast.success("Substack connected.");
      setOpenDrawer(null);
      setSubstackFeedUrl("");
      const refreshed = await fetchWithTimeout("/api/evidence/sources", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (refreshed.ok) {
        const data = (await refreshed.json()) as {
          sources?: EvidenceSourceSummary[];
        };
        setSources(data.sources ?? []);
      }
    } catch (err) {
      logger.error("Substack connect failed", err);
      toast.error("Couldn't connect Substack.");
    } finally {
      setConnecting(null);
    }
  }, [substackFeedUrl]);

  const disconnectSource = useCallback(
    async (provider: EvidenceSourceSummary["provider"]) => {
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          toast.error("Please sign in.");
          return;
        }
        const token = await currentUser.getIdToken();
        const res = await fetchWithTimeout(
          `/api/evidence/sources/${provider}/disconnect`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        if (!res.ok) {
          toast.error("Couldn't disconnect source.");
          return;
        }
        toast.success("Source disconnected.");
        setOpenDrawer(null);
        const refreshed = await fetchWithTimeout("/api/evidence/sources", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (refreshed.ok) {
          const data = (await refreshed.json()) as {
            sources?: EvidenceSourceSummary[];
          };
          setSources(data.sources ?? []);
        }
      } catch (err) {
        logger.error(`Failed to disconnect ${provider}`, err);
        toast.error("Couldn't disconnect source.");
      }
    },
    [],
  );

  const handleGitHubConnect = useCallback(() => {
    setConnecting("github");
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          toast.error("Please sign in to connect GitHub.");
          setConnecting(null);
          return;
        }
        const token = await currentUser.getIdToken();
        const res = await fetchWithTimeout("/api/github/connect", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          toast.error(
            err.error || "GitHub connection is not available right now.",
          );
          setConnecting(null);
          return;
        }
        const data = (await res.json()) as { url?: string };
        if (data.url) {
          window.location.href = data.url;
          return;
        }
        toast.error("Could not start GitHub connection. Please try again.");
        setConnecting(null);
      } catch (err) {
        logger.error("GitHub connect failed:", err);
        toast.error("Something went wrong connecting to GitHub.");
        setConnecting(null);
      }
    })();
  }, []);

  const attachSourceToProject = useCallback(
    async (project: Project, kind: PacketAttachKind) => {
      const source =
        kind === "live-url" ? builder?.projectUrl : attachableGitHubRepo;
      if (!source) {
        toast.error("That source is not connected yet.");
        return;
      }
      const attachKey = `${project.id}:${kind}`;
      setAttachingKey(attachKey);
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          toast.error("Please sign in.");
          return;
        }
        const token = await currentUser.getIdToken();
        const res = await fetchWithTimeout(
          `/api/builder/projects/${project.id}`,
          {
            method: "PATCH",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(
              kind === "live-url"
                ? { projectUrl: source }
                : { githubRepoUrl: source },
            ),
          },
        );
        if (!res.ok) {
          toast.error("Couldn't attach that source to the project.");
          return;
        }
        toast.success("Source attached to project.");
        await refetch();
        router.refresh();
      } catch (err) {
        logger.error("Failed to attach source to project", err);
        toast.error("Couldn't attach that source to the project.");
      } finally {
        setAttachingKey(null);
      }
    },
    [attachableGitHubRepo, builder?.projectUrl, refetch, router],
  );

  if (!authLoading && !user) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground">
            Sign in required
          </h1>
          <p className="mt-3 text-[14px] text-foreground-secondary">
            You need to be signed in to connect accounts.
          </p>
          <Button asChild className="mt-6" size="lg">
            <Link href="/signin">Sign in</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (viewState === "loading") {
    return (
      <div className="relative min-h-dvh">
        <div className="relative z-10 px-4 py-8 sm:px-8 sm:py-10 md:px-12 md:pl-24">
          <div className="mx-auto max-w-[820px] space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} variant="card" className="h-16" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (viewState === "error") {
    return (
      <PageShell>
        <div className="mx-auto flex max-w-[720px] items-center justify-center px-6 py-24">
          <Surface
            variant="panel"
            radius="xl"
            padding="xl"
            className="w-full text-center"
          >
            <AlertTriangle
              size={28}
              strokeWidth={1.5}
              className="mx-auto text-destructive"
            />
            <h1 className="mt-4 text-2xl font-bold text-foreground">
              Couldn&apos;t load sources
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm text-foreground-secondary">
              {errorMessage ??
                "Something went wrong loading your source settings."}
            </p>
            <Button
              onClick={() => {
                void refetch();
              }}
              className="mt-6"
              size="lg"
              leftIcon={<RotateCcw size={16} strokeWidth={1.5} />}
            >
              Retry
            </Button>
          </Surface>
        </div>
      </PageShell>
    );
  }

  if (viewState === "not-signed-in") {
    return (
      <PageShell>
        <div className="flex items-center justify-center px-6 py-32">
          <div className="max-w-md text-center">
            <h1 className="text-2xl font-bold text-foreground">
              Sign in required
            </h1>
            <p className="mt-3 text-sm text-foreground-secondary">
              You need to be signed in to connect accounts.
            </p>
            <Button asChild className="mt-6" size="lg">
              <Link href="/signin">Sign in</Link>
            </Button>
          </div>
        </div>
      </PageShell>
    );
  }

  if (viewState === "not-builder" || !builder) {
    return (
      <PageShell>
        <div className="flex items-center justify-center px-6 py-32">
          <div className="max-w-md text-center">
            <h1 className="text-2xl font-bold text-foreground">
              Finish setting up your project identity
            </h1>
            <p className="mt-3 text-sm text-foreground-secondary">
              Head to settings to complete your identity before connecting work
              sources.
            </p>
            <Button asChild className="mt-6" size="lg">
              <Link href="/app/settings">Go to settings</Link>
            </Button>
          </div>
        </div>
      </PageShell>
    );
  }

  const hasGithub = Boolean(builder?.githubUsername);
  const hasUrl = Boolean(builder?.projectUrl);
  const sourceByProvider = (provider: EvidenceSourceSummary["provider"]) =>
    sources.find((source) => source.provider === provider);
  const squareSource = sourceByProvider("square");
  const instagramSource = sourceByProvider("instagram");
  const substackSource = sourceByProvider("substack");
  const gbpSource = sourceByProvider("gbp");

  const githubRow: RowDef = {
    key: "github",
    name: "GitHub",
    icon: Github,
    status: hasGithub ? "connected" : "disconnected",
    statusLabel: hasGithub
      ? `github.com/${builder?.githubUsername}`
      : "Optional — sync repos and auto-log commits.",
    proofLabel: "Feeds Now and project evidence",
    primaryAction: "Connect",
  };

  const urlRow: RowDef = {
    key: "url",
    name: "URL Monitor",
    icon: Globe,
    status: hasUrl ? "connected" : "disconnected",
    statusLabel: hasUrl
      ? `Last checked just now · ${builder?.projectUrl}`
      : "Not connected",
    proofLabel: "Monitors the live artifact",
    primaryAction: "Connect",
  };

  const resendRow: RowDef = {
    key: "resend",
    name: "Resend / Email",
    icon: Mail,
    status: "connected",
    statusLabel: "Email delivery enabled",
    proofLabel: "Delivers project updates",
    primaryAction: "Connect",
  };

  const badgeRow: RowDef = {
    key: "badge",
    name: "Badge embed",
    icon: Link2,
    status: "always-available",
    statusLabel: "Embed your Buffalo badge anywhere",
    proofLabel: "Carries projects outside Buffalo",
    primaryAction: "Manage",
  };

  const squareRow: RowDef = {
    key: "square",
    name: "Square",
    icon: Store,
    status: sourceStatus(squareSource?.status),
    statusLabel: squareSource
      ? squareSource.externalHandle || "Square connected"
      : "Webhook ingest for catalog & orders when connected.",
    proofLabel: "Advanced commerce evidence",
    primaryAction: "Connect",
  };

  const instagramRow: RowDef = {
    key: "instagram",
    name: "Instagram",
    icon: Instagram,
    status: sourceStatus(instagramSource?.status),
    statusLabel: instagramSource
      ? instagramSource.externalHandle || "Instagram connected"
      : "Account links save; posts → work entries not enabled yet.",
    proofLabel: "Advanced audience evidence",
    primaryAction: "Connect",
  };

  const substackRow: RowDef = {
    key: "substack",
    name: "Substack",
    icon: Newspaper,
    status: sourceStatus(substackSource?.status),
    statusLabel: substackSource
      ? substackSource.externalHandle || "Substack connected"
      : "RSS saves; automatic ingest not wired yet.",
    proofLabel: "Advanced writing evidence",
    primaryAction: "Connect",
  };

  const gbpRow: RowDef = {
    key: "gbp",
    name: "Google Business Profile",
    icon: MapPin,
    status: sourceStatus(gbpSource?.status),
    statusLabel: gbpSource
      ? gbpSource.externalHandle || "Business Profile connected"
      : "Sync reviews and performance metrics.",
    proofLabel: "Advanced local-business evidence",
    primaryAction: "Connect",
  };

  const nothingConnected = !hasGithub && !hasUrl;
  const coreConnectedCount = Number(hasGithub) + Number(hasUrl);
  const advancedConnectedCount = sources.filter(
    (source) => source.status === "connected" || source.status === "stale",
  ).length;
  const staleSourceCount = sources.filter(
    (source) => source.status === "stale",
  ).length;
  const sourceHealthAction: SourceHealthAction = !hasGithub
    ? {
        type: "button",
        label: "Connect GitHub",
        onClick: handleGitHubConnect,
        busy: connecting === "github",
      }
    : !hasUrl
      ? {
          type: "button",
          label: "Add live URL",
          onClick: () => setOpenDrawer("url"),
        }
      : {
          type: "link",
          label: "Open project queue",
          href: "/app",
        };

  return (
    <>
      <PageShell>
        <div className="mx-auto max-w-[900px] space-y-6">
          <PageHeader
            eyebrow="Sources"
            title="Connect the sources that prove the work."
            description="Start with the places reviewers can inspect now. GitHub and live URLs feed the project workflow first; utilities and advanced pilots support the send loop after that."
          />

          <SourceHealthPanel
            coreConnectedCount={coreConnectedCount}
            advancedConnectedCount={advancedConnectedCount}
            staleCount={staleSourceCount}
            nothingConnected={nothingConnected}
            nextAction={sourceHealthAction}
          />

          <PacketBindingsPanel
            projects={projects}
            builderProjectUrl={builder.projectUrl}
            builderGithubRepoUrl={attachableGitHubRepo}
            attachingKey={attachingKey}
            onAttachSource={(project, kind) => {
              void attachSourceToProject(project, kind);
            }}
          />

          {nothingConnected && (
            <Surface
              variant="panel"
              radius="xl"
              padding="xl"
              className="border-dashed text-center"
            >
              <Link2
                size={24}
                strokeWidth={1.5}
                className="mx-auto text-foreground-secondary"
              />
              <p className="mt-3 text-[14px] font-medium text-foreground">
                Nothing connected yet. Start with GitHub or a live URL so
                Buffalo can turn real activity into project evidence
                immediately.
              </p>
            </Surface>
          )}

          <SourceSection
            title="Core project sources"
            description="These are the first connections to set up because they create inspectable project evidence."
            count={`${coreConnectedCount}/2 connected`}
          >
            <SourceRow
              row={githubRow}
              onAction={handleGitHubConnect}
              onManage={() => setOpenDrawer("github")}
              busy={connecting === "github"}
            />
            <SourceRow
              row={urlRow}
              onAction={() => setOpenDrawer("url")}
              onManage={() => setOpenDrawer("url")}
            />
          </SourceSection>

          <SourceSection
            title="Project distribution utilities"
            description="These help projects travel after the evidence exists."
          >
            <SourceRow
              row={resendRow}
              onManage={() => setOpenDrawer("resend")}
            />
            <SourceRow row={badgeRow} onManage={() => setOpenDrawer("badge")} />
          </SourceSection>

          <SourceSection
            title="Advanced evidence pilots"
            description="Connect these when they match the kind of work you need to prove."
          >
            <SourceRow
              row={squareRow}
              onAction={() => startOAuthSource("square")}
              onManage={() => setOpenDrawer("square")}
              busy={connecting === "square"}
            />
            <SourceRow
              row={instagramRow}
              onAction={() => startOAuthSource("instagram")}
              onManage={() => setOpenDrawer("instagram")}
              busy={connecting === "instagram"}
            />
            <SourceRow
              row={substackRow}
              onAction={() => setOpenDrawer("substack")}
              onManage={() => setOpenDrawer("substack")}
              busy={connecting === "substack"}
            />
            <SourceRow
              row={gbpRow}
              onAction={() => startOAuthSource("gbp")}
              onManage={() => setOpenDrawer("gbp")}
              busy={connecting === "gbp"}
            />
          </SourceSection>
        </div>
      </PageShell>

      {/* GitHub Drawer */}
      <SideDrawer
        open={openDrawer === "github"}
        onClose={() => setOpenDrawer(null)}
        title="GitHub"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4 rounded-panel border border-glass-border bg-glass-fill px-4 py-3">
            <div className="flex items-center gap-2">
              <StatusDot state={hasGithub ? "connected" : "disconnected"} />
              <p className="text-[13px] text-foreground-secondary">
                github.com/{builder?.githubUsername ?? "—"}
              </p>
            </div>
            {hasGithub && (
              <button
                type="button"
                onClick={() => {
                  void (async () => {
                    try {
                      const { getAuth } = await import("firebase/auth");
                      const currentUser = getAuth().currentUser;
                      if (!currentUser) {
                        toast.error("Please sign in.");
                        return;
                      }
                      const token = await currentUser.getIdToken();
                      const res = await fetchWithTimeout("/api/builder", {
                        method: "PUT",
                        headers: {
                          Authorization: `Bearer ${token}`,
                          "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                          githubUsername: "",
                          githubRepoUrl: "",
                          githubSyncRepos: [],
                        }),
                      });
                      if (!res.ok) {
                        toast.error("Failed to disconnect GitHub.");
                        return;
                      }
                      toast.success("GitHub disconnected.");
                      setOpenDrawer(null);
                      setSyncSelected(new Set());
                      await refetch();
                      router.refresh();
                    } catch (err) {
                      logger.error("Failed to disconnect GitHub", err);
                      toast.error("Failed to disconnect GitHub.");
                    }
                  })();
                }}
                className="text-[13px] font-medium text-destructive transition-opacity hover:opacity-80"
              >
                Disconnect
              </button>
            )}
          </div>

          {/* Repo Sync */}
          <Surface as="section" variant="panel" radius="lg" padding="lg">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[14px] font-semibold text-foreground">
                Repo Sync
              </h3>
              <span className="text-[11px] text-foreground-secondary">
                {syncSavedAt ? "Saved" : `${syncSelected.size} selected`}
              </span>
            </div>

            {!hasGithub && (
              <p className="text-[13px] text-foreground-secondary">
                Connect GitHub first to choose repos.
              </p>
            )}

            {hasGithub && reposLoading && (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} variant="card" className="h-12" />
                ))}
              </div>
            )}

            {hasGithub && !reposLoading && reposError === "disconnected" && (
              <div className="rounded-panel border border-dashed border-glass-border bg-glass-fill p-4">
                <p className="text-[13px] text-foreground">
                  GitHub session expired. Reconnect to choose repos.
                </p>
                <button
                  type="button"
                  onClick={handleGitHubConnect}
                  className="mt-3 inline-flex h-9 items-center rounded-input bg-foreground px-4 text-[12px] font-semibold text-background"
                >
                  Reconnect GitHub
                </button>
              </div>
            )}

            {hasGithub && !reposLoading && reposError === "rate_limited" && (
              <div className="rounded-panel border border-dashed border-glass-border bg-glass-fill p-4">
                <p className="text-[13px] text-foreground-secondary">
                  GitHub rate limit hit. Try again in a minute.
                </p>
                <button
                  type="button"
                  onClick={() => setReposLoadNonce((value) => value + 1)}
                  className="mt-3 inline-flex h-9 items-center rounded-input bg-foreground px-4 text-[12px] font-semibold text-background"
                >
                  Retry
                </button>
              </div>
            )}

            {hasGithub && !reposLoading && reposError === "error" && (
              <div className="rounded-panel border border-dashed border-glass-border bg-glass-fill p-4">
                <p className="text-[13px] text-foreground-secondary">
                  Couldn&apos;t load repos. Try again shortly.
                </p>
                <button
                  type="button"
                  onClick={() => setReposLoadNonce((value) => value + 1)}
                  className="mt-3 inline-flex h-9 items-center rounded-input bg-foreground px-4 text-[12px] font-semibold text-background"
                >
                  Retry
                </button>
              </div>
            )}

            {hasGithub &&
              !reposLoading &&
              !reposError &&
              repos.length === 0 && (
                <p className="text-[13px] text-foreground-secondary">
                  No repos found on your GitHub account.
                </p>
              )}

            {hasGithub && !reposLoading && !reposError && repos.length > 0 && (
              <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
                {repos.map((repo) => {
                  const enabled = syncSelected.has(repo.html_url);
                  const pushed = new Date(repo.pushed_at);
                  const ago = formatRelativeShort(pushed);
                  return (
                    <div
                      key={repo.id}
                      className="flex items-center gap-3 rounded-panel border border-glass-border bg-glass-fill px-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-[13px] font-medium text-foreground">
                            {repo.name}
                          </p>
                          {repo.private && (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-glass-border px-1.5 py-0.5 text-[10px] text-foreground-secondary">
                              <Lock size={10} strokeWidth={1.5} />
                              Private
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-foreground-secondary">
                          {repo.language && (
                            <span className="rounded-full bg-glass-fill-elevated px-2 py-0.5">
                              {repo.language}
                            </span>
                          )}
                          <span>Last commit {ago}</span>
                        </div>
                      </div>
                      <Switch
                        checked={enabled}
                        onChange={() => toggleRepoSync(repo.html_url)}
                        label={`Sync ${repo.name}`}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </Surface>

          {/* Webhook health */}
          <Surface as="section" variant="panel" radius="lg" padding="lg">
            <h3 className="mb-3 text-[14px] font-semibold text-foreground">
              Webhook health
            </h3>
            {hasGithub && webhookDeliveries.length > 0 ? (
              <div className="space-y-2">
                {webhookDeliveries.slice(0, 5).map((delivery) => (
                  <div
                    key={delivery.id}
                    className="rounded-panel border border-glass-border bg-glass-fill px-3 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="truncate text-[13px] font-medium text-foreground">
                        {delivery.repository ?? "GitHub delivery"}
                      </p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          delivery.processedStatus === "failed"
                            ? "bg-destructive/10 text-destructive"
                            : delivery.processedStatus === "ok"
                              ? "bg-success/10 text-success"
                              : "bg-glass-fill-elevated text-foreground-secondary"
                        }`}
                      >
                        {delivery.processedStatus ?? "received"}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-foreground-secondary">
                      {delivery.receivedAt
                        ? formatRelativeShort(new Date(delivery.receivedAt))
                        : "Recently"}
                      {delivery.createdWorkEntryCount > 0
                        ? ` · ${delivery.createdWorkEntryCount} work entries`
                        : ""}
                    </p>
                    {delivery.processError && (
                      <p className="mt-1 line-clamp-2 text-[11px] text-destructive">
                        {delivery.processError}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : hasGithub ? (
              <div className="rounded-panel border border-dashed border-glass-border bg-glass-fill p-6 text-center">
                <Webhook
                  size={20}
                  strokeWidth={1.5}
                  className="mx-auto text-foreground-secondary"
                />
                <p className="mt-3 text-[13px] font-medium text-foreground">
                  No webhook activity. Push a commit to verify.
                </p>
              </div>
            ) : (
              <p className="text-[13px] text-foreground-secondary">
                Connect GitHub to monitor webhook deliveries.
              </p>
            )}
          </Surface>

          <div className="flex items-center justify-between gap-4 rounded-panel border border-glass-border bg-glass-fill px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-medium text-foreground">
                Auto-log commits as work entries
              </p>
              <p className="mt-1 text-[12px] text-foreground-secondary">
                Commits sync as entries in your work log.
              </p>
            </div>
            <Switch
              checked={autoLog}
              onChange={(v) => {
                const previous = autoLog;
                setAutoLog(v);
                void persistAutoLog(v).then((ok) => {
                  if (!ok) {
                    setAutoLog(previous);
                  }
                });
              }}
              label="Auto-log commits as work entries"
            />
          </div>
        </div>
      </SideDrawer>

      {/* URL Monitor */}
      <SideDrawer
        open={openDrawer === "url"}
        onClose={() => setOpenDrawer(null)}
        title="URL Monitor"
      >
        <div className="space-y-4">
          {hasUrl ? (
            <>
              <div className="rounded-panel border border-glass-border bg-glass-fill px-4 py-3">
                <p className="text-[12px] font-medium text-foreground-secondary">
                  Current URL
                </p>
                <p className="mt-1 truncate text-[14px] text-foreground">
                  {builder?.projectUrl}
                </p>
              </div>

              <div className="rounded-panel border border-glass-border bg-glass-fill px-4 py-3">
                <label
                  htmlFor="check-frequency"
                  className="text-[12px] font-medium text-foreground-secondary"
                >
                  Check frequency
                </label>
                <select
                  id="check-frequency"
                  value={checkFrequency}
                  onChange={(e) =>
                    setCheckFrequency(e.target.value as "1h" | "6h" | "24h")
                  }
                  className="mt-2 h-10 w-full rounded-input border border-glass-border bg-glass-fill px-3 text-[14px] text-foreground outline-none focus:border-primary/40"
                >
                  <option value="1h">Every hour</option>
                  <option value="6h">Every 6 hours</option>
                  <option value="24h">Every 24 hours</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => {
                  void (async () => {
                    try {
                      const { getAuth } = await import("firebase/auth");
                      const currentUser = getAuth().currentUser;
                      if (!currentUser) {
                        toast.error("Please sign in.");
                        return;
                      }
                      const token = await currentUser.getIdToken();
                      const res = await fetchWithTimeout("/api/builder", {
                        method: "PUT",
                        headers: {
                          Authorization: `Bearer ${token}`,
                          "Content-Type": "application/json",
                        },
                        body: JSON.stringify({ projectUrl: "" }),
                      });
                      if (!res.ok) {
                        toast.error("Failed to remove URL.");
                        return;
                      }
                      toast.success("URL monitoring removed.");
                      setOpenDrawer(null);
                      setUrlInput("");
                      await refetch();
                      router.refresh();
                    } catch (err) {
                      logger.error("Failed to remove URL", err);
                      toast.error("Failed to remove URL.");
                    }
                  })();
                }}
                className="text-[13px] font-medium text-destructive transition-opacity hover:opacity-80"
              >
                Remove URL
              </button>
            </>
          ) : (
            <div className="space-y-3">
              <label
                htmlFor="url-input"
                className="text-[13px] font-medium text-foreground-secondary"
              >
                Project URL
              </label>
              <input
                id="url-input"
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://your-project.com"
                className="h-10 w-full rounded-input border border-glass-border bg-glass-fill px-3 text-[14px] text-foreground placeholder:text-foreground-secondary outline-none focus:border-primary/40"
              />
              <button
                type="button"
                onClick={() => {
                  if (!urlInput.trim()) {
                    toast.error("Enter a URL.");
                    return;
                  }
                  void (async () => {
                    try {
                      const { getAuth } = await import("firebase/auth");
                      const currentUser = getAuth().currentUser;
                      if (!currentUser) {
                        toast.error("Please sign in.");
                        return;
                      }
                      const token = await currentUser.getIdToken();
                      const res = await fetchWithTimeout("/api/builder", {
                        method: "PUT",
                        headers: {
                          Authorization: `Bearer ${token}`,
                          "Content-Type": "application/json",
                        },
                        body: JSON.stringify({ projectUrl: urlInput.trim() }),
                      });
                      if (!res.ok) {
                        toast.error("Failed to start URL monitoring.");
                        return;
                      }
                      toast.success(
                        "URL monitoring will start within an hour.",
                      );
                      setOpenDrawer(null);
                      await refetch();
                    } catch (err) {
                      logger.error("Failed to start URL monitoring", err);
                      toast.error("Failed to start URL monitoring.");
                    }
                  })();
                }}
                className="inline-flex h-10 items-center rounded-input bg-foreground px-4 text-[13px] font-semibold text-background"
              >
                Start monitoring
              </button>
            </div>
          )}
        </div>
      </SideDrawer>

      {/* Resend / Email */}
      <SideDrawer
        open={openDrawer === "resend"}
        onClose={() => setOpenDrawer(null)}
        title="Resend / Email"
      >
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-4 rounded-panel border border-glass-border bg-glass-fill px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-medium text-foreground">
                Weekly digest emails
              </p>
              <p className="mt-1 text-[12px] text-foreground-secondary">
                Sent every Sunday. Includes your work summary and new
                opportunities.
              </p>
            </div>
            <Switch
              checked={weeklyDigest}
              onChange={(v) => {
                const previous = weeklyDigest;
                setWeeklyDigest(v);
                void persistNotificationPreference({ weeklyDigest: v }).then(
                  (ok) => {
                    if (!ok) {
                      setWeeklyDigest(previous);
                    }
                  },
                );
              }}
              label="Weekly digest emails"
            />
          </div>
          <div className="flex items-start justify-between gap-4 rounded-panel border border-glass-border bg-glass-fill px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-medium text-foreground">
                Notification emails
              </p>
              <p className="mt-1 text-[12px] text-foreground-secondary">
                Vouch received, page viewed.
              </p>
            </div>
            <Switch
              checked={notificationEmails}
              onChange={(v) => {
                const previous = notificationEmails;
                setNotificationEmails(v);
                void persistNotificationPreference({
                  notificationEmails: v,
                }).then((ok) => {
                  if (!ok) {
                    setNotificationEmails(previous);
                  }
                });
              }}
              label="Notification emails"
            />
          </div>
        </div>
      </SideDrawer>

      <SideDrawer
        open={openDrawer === "square"}
        onClose={() => setOpenDrawer(null)}
        title="Square"
      >
        <div className="space-y-4">
          <div className="rounded-panel border border-glass-border bg-glass-fill px-4 py-3">
            <p className="text-[13px] text-foreground-secondary">
              Sync catalog items, orders, and payments into project evidence.
            </p>
            {squareSource && (
              <p className="mt-2 text-[13px] text-foreground">
                Connected as {squareSource.externalHandle ?? "Square"}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => startOAuthSource("square")}
            disabled={connecting === "square"}
            className="inline-flex h-10 items-center rounded-input bg-foreground px-4 text-[13px] font-semibold text-background disabled:opacity-50"
          >
            {squareSource ? "Reconnect Square" : "Connect Square"}
          </button>
        </div>
      </SideDrawer>

      <SideDrawer
        open={openDrawer === "instagram"}
        onClose={() => setOpenDrawer(null)}
        title="Instagram"
      >
        <div className="space-y-4">
          <div className="rounded-panel border border-glass-border bg-glass-fill px-4 py-3">
            <p className="text-[13px] text-foreground-secondary">
              Sync Instagram posts and engagement metrics as creator evidence.
            </p>
            {instagramSource && (
              <p className="mt-2 text-[13px] text-foreground">
                Connected as {instagramSource.externalHandle ?? "Instagram"}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => startOAuthSource("instagram")}
            disabled={connecting === "instagram"}
            className="inline-flex h-10 items-center rounded-input bg-foreground px-4 text-[13px] font-semibold text-background disabled:opacity-50"
          >
            {instagramSource ? "Reconnect Instagram" : "Connect Instagram"}
          </button>
        </div>
      </SideDrawer>

      <SideDrawer
        open={openDrawer === "substack"}
        onClose={() => setOpenDrawer(null)}
        title="Substack"
      >
        <div className="space-y-3">
          <label
            htmlFor="substack-feed-url"
            className="text-[13px] font-medium text-foreground-secondary"
          >
            RSS feed URL
          </label>
          <input
            id="substack-feed-url"
            type="url"
            value={substackFeedUrl}
            onChange={(e) => setSubstackFeedUrl(e.target.value)}
            placeholder="https://yourname.substack.com/feed"
            className="h-10 w-full rounded-input border border-glass-border bg-glass-fill px-3 text-[14px] text-foreground placeholder:text-foreground-secondary outline-none focus:border-primary/40"
          />
          {substackSource && (
            <p className="text-[12px] text-foreground-secondary">
              Connected: {substackSource.externalHandle ?? "Substack"}
            </p>
          )}
          <button
            type="button"
            onClick={() => void connectSubstack()}
            disabled={connecting === "substack"}
            className="inline-flex h-10 items-center rounded-input bg-foreground px-4 text-[13px] font-semibold text-background disabled:opacity-50"
          >
            {substackSource ? "Reconnect Substack" : "Connect Substack"}
          </button>
        </div>
      </SideDrawer>

      <SideDrawer
        open={openDrawer === "gbp"}
        onClose={() => setOpenDrawer(null)}
        title="Google Business Profile"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4 rounded-panel border border-glass-border bg-glass-fill px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <StatusDot state={sourceStatus(gbpSource?.status)} />
              <p className="truncate text-[13px] text-foreground-secondary">
                {gbpSource?.externalHandle ?? "Not connected"}
              </p>
            </div>
            {gbpSource && (
              <button
                type="button"
                onClick={() => void disconnectSource("gbp")}
                className="text-[13px] font-medium text-destructive transition-opacity hover:opacity-80"
              >
                Disconnect
              </button>
            )}
          </div>
          {builder.gbpStats ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-panel border border-glass-border bg-glass-fill px-4 py-3">
                <p className="text-[12px] font-medium text-foreground-secondary">
                  Average rating
                </p>
                <p className="mt-1 text-[24px] font-bold text-foreground">
                  {builder.gbpStats.averageRating.toFixed(1)}
                </p>
              </div>
              <div className="rounded-panel border border-glass-border bg-glass-fill px-4 py-3">
                <p className="text-[12px] font-medium text-foreground-secondary">
                  Total reviews
                </p>
                <p className="mt-1 text-[24px] font-bold text-foreground">
                  {builder.gbpStats.totalReviews}
                </p>
              </div>
            </div>
          ) : null}
          {!gbpSource && (
            <div className="rounded-panel border border-dashed border-glass-border bg-glass-fill p-6 text-center">
              <MapPin
                size={24}
                strokeWidth={1.5}
                className="mx-auto text-foreground-secondary"
              />
              <p className="mt-3 text-[14px] font-medium text-foreground">
                Connect Google Business Profile to turn reviews and local
                performance into project evidence.
              </p>
              <button
                type="button"
                onClick={() => startOAuthSource("gbp")}
                disabled={connecting === "gbp"}
                className="mt-4 inline-flex h-10 items-center rounded-input bg-foreground px-4 text-[13px] font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {connecting === "gbp"
                  ? "Connecting..."
                  : "Connect Google Business Profile"}
              </button>
            </div>
          )}
        </div>
      </SideDrawer>

      {/* Badge embed */}
      <SideDrawer
        open={openDrawer === "badge"}
        onClose={() => setOpenDrawer(null)}
        title="Badge embed"
      >
        <div className="space-y-4">
          {[
            {
              label: "Buffalo Builder",
              code: `<a href="https://buffaloprojects.com/b/${builder?.handle ?? "[handle]"}"><img src="https://buffaloprojects.com/badges/builder.svg" alt="Buffalo Builder" /></a>`,
            },
            {
              label: "Built with Buffalo",
              code: `<a href="https://buffaloprojects.com"><img src="https://buffaloprojects.com/badges/built-with.svg" alt="Built with Buffalo" /></a>`,
            },
          ].map((b) => (
            <div
              key={b.label}
              className="rounded-panel border border-glass-border bg-glass-fill p-4"
            >
              <div className="flex items-center justify-between">
                <p className="text-[14px] font-semibold text-foreground">
                  {b.label}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard
                      .writeText(b.code)
                      .then(() => toast.success("Copied to clipboard"));
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-control px-3 text-[13px] font-medium text-foreground-secondary transition-colors hover:bg-glass-fill-elevated hover:text-foreground"
                >
                  <Clipboard size={14} strokeWidth={1.5} />
                  Copy
                </button>
              </div>
              <pre className="mt-3 overflow-x-auto rounded-control border border-glass-border bg-glass-fill-elevated p-3 text-[12px] text-foreground-secondary">
                <code>{b.code}</code>
              </pre>
            </div>
          ))}
        </div>
      </SideDrawer>

      {/* Hidden tag — keep import for future iconography */}
      <span className="sr-only">
        <Activity />
      </span>
    </>
  );
}
