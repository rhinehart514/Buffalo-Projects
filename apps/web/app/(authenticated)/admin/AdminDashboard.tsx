"use client";

import { AnimatePresence, m } from "framer-motion";
import {
  Ban,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  Play,
  ScrollText,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { ApplicationCard } from "./components/ApplicationCard";
import { OpportunitiesPanel } from "./components/OpportunitiesPanel";
import type { Application, BuilderItem, Tab } from "./types";

import { PageShell } from "@/components/page-shell";
import { Chip, ConfirmDialog, StatusDot } from "@/components/ui-next";
import { slideUp, smoothTransition } from "@/lib/animations";
import { getIdToken } from "@/lib/getIdToken";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import { logger } from "@/utils/logger";

interface DestructiveAction {
  title: string;
  description: string;
  confirmLabel: string;
  destructive: boolean;
  run: () => Promise<void> | void;
}

const TABS: { key: Tab; label: string }[] = [
  { key: "users", label: "Users" },
  { key: "cohorts", label: "Cohorts" },
  { key: "opportunities", label: "Opportunities" },
  { key: "access", label: "Access" },
  { key: "vouches", label: "Vouches" },
  { key: "logs", label: "Logs" },
  { key: "crons", label: "Crons" },
];

export function AdminDashboard() {
  const { user } = useAuthStore();
  const [tab, setTab] = useState<Tab>("users");
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  // Pending destructive action — only routes through ConfirmDialog.
  const [pendingDestructive, setPendingDestructive] =
    useState<DestructiveAction | null>(null);
  const [destructiveLoading, setDestructiveLoading] = useState(false);

  // Users / applications data
  const [applications, setApplications] = useState<Application[]>([]);
  const [allApplications, setAllApplications] = useState<Application[]>([]);
  const [filter, setFilter] = useState<
    "all" | "pending" | "accepted" | "rejected"
  >("pending");
  const [appsLoading, setAppsLoading] = useState(true);

  const [builders, setBuilders] = useState<BuilderItem[]>([]);
  const [buildersLoading, setBuildersLoading] = useState(false);

  // Verify admin access
  useEffect(() => {
    if (!user) {
      setIsAdmin(false);
      return;
    }
    const checkAdmin = async () => {
      try {
        const idToken = await getIdToken();
        if (!idToken) {
          setIsAdmin(false);
          return;
        }
        const res = await fetch("/api/admin/verify", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { isAdmin: boolean };
          setIsAdmin(data.isAdmin);
        } else {
          setIsAdmin(false);
        }
      } catch (_err) {
        setIsAdmin(false);
      }
    };
    void checkAdmin();
  }, [user]);

  // Load all applications for counts
  useEffect(() => {
    if (!user) {
      setAllApplications([]);
      return;
    }
    const load = async () => {
      try {
        const idToken = await getIdToken();
        if (!idToken) {
          return;
        }
        const res = await fetch("/api/admin/applications?status=all", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { applications?: Application[] };
          setAllApplications(data.applications ?? []);
        }
      } catch (_err) {
        /* counts stay at 0 — acceptable */
      }
    };
    void load();
  }, [user]);

  // Load filtered applications
  useEffect(() => {
    if (!user) {
      setApplications([]);
      setAppsLoading(false);
      return;
    }
    const load = async () => {
      try {
        const idToken = await getIdToken();
        if (!idToken) {
          setApplications([]);
          return;
        }
        const res = await fetch(`/api/admin/applications?status=${filter}`, {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { applications?: Application[] };
          setApplications(data.applications ?? []);
        }
      } catch (err) {
        logger.error("Failed to load admin/applications:", err);
        toast.error("Something went wrong. Please try again.");
      } finally {
        setAppsLoading(false);
      }
    };
    void load();
  }, [filter, user]);

  // Load builders when admin views account or access boundaries.
  const reloadBuilders = useCallback(async () => {
    if (!user) {
      return;
    }
    setBuildersLoading(true);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }
      const res = await fetch("/api/admin/builders", {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as BuilderItem[];
        setBuilders(data);
      }
    } catch (err) {
      logger.error("Failed to load admin/builders:", err);
    } finally {
      setBuildersLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if ((tab !== "users" && tab !== "access") || !user) {
      return;
    }
    void reloadBuilders();
  }, [tab, user, reloadBuilders]);

  const handleDecision = (appId: string, decision: "accepted" | "rejected") => {
    const isDestructive = decision === "rejected";
    const run = async () => {
      try {
        const idToken = await getIdToken();
        if (!idToken) {
          return;
        }
        const endpoint =
          decision === "accepted"
            ? `/api/admin/applications/${appId}/accept`
            : `/api/admin/applications/${appId}/reject`;
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
        });
        if (res.ok) {
          const updater = (a: Application) =>
            a.id === appId
              ? {
                  ...a,
                  status: decision,
                  ...(decision === "accepted"
                    ? { inviteStatus: "sent" as const }
                    : {}),
                }
              : a;
          setApplications((prev) => prev.map(updater));
          setAllApplications((prev) => prev.map(updater));
          toast.success(
            decision === "accepted"
              ? "Application accepted"
              : "Application rejected",
          );
        }
      } catch (err) {
        logger.error("Failed to update application:", err);
        toast.error("Something went wrong. Please try again.");
      }
    };

    if (isDestructive) {
      setPendingDestructive({
        title: "Reject this application?",
        description:
          "The applicant will not receive an invite. You can revisit this from the Rejected filter.",
        confirmLabel: "Reject application",
        destructive: true,
        run,
      });
    } else {
      void run();
    }
  };

  const counts = useMemo(
    () => ({
      pending: allApplications.filter((a) => a.status === "pending").length,
      accepted: allApplications.filter((a) => a.status === "accepted").length,
      rejected: allApplications.filter((a) => a.status === "rejected").length,
    }),
    [allApplications],
  );

  const onConfirmDestructive = async () => {
    if (!pendingDestructive) {
      return;
    }
    setDestructiveLoading(true);
    try {
      await pendingDestructive.run();
    } finally {
      setDestructiveLoading(false);
      setPendingDestructive(null);
    }
  };

  // ─── Builder destructive handlers ──────────────────────────────────

  const suspendBuilder = useCallback(async (builder: BuilderItem) => {
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }
      const isSuspended = builder.status === "suspended";
      const res = await fetch(`/api/admin/builders/${builder.uid}/suspend`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ suspend: !isSuspended }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const nextStatus = isSuspended ? "active" : "suspended";
      setBuilders((prev) =>
        prev.map((b) =>
          b.uid === builder.uid ? { ...b, status: nextStatus } : b,
        ),
      );
      toast.success(
        isSuspended
          ? `${builder.name} reinstated`
          : `${builder.name} suspended`,
      );
    } catch (err) {
      logger.error("Failed to suspend builder:", err);
      toast.error("Something went wrong. Please try again.");
    }
  }, []);

  const deleteBuilder = useCallback(async (builder: BuilderItem) => {
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }
      const res = await fetch(`/api/admin/builders/${builder.uid}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      setBuilders((prev) =>
        prev.map((b) =>
          b.uid === builder.uid ? { ...b, status: "deleted" } : b,
        ),
      );
      toast.success(`${builder.name} deleted`);
    } catch (err) {
      logger.error("Failed to delete builder:", err);
      toast.error("Something went wrong. Please try again.");
    }
  }, []);

  if (isAdmin === null) {
    return (
      <div className="flex items-center justify-center px-6 py-32 text-foreground">
        <p className="text-sm text-foreground-secondary">Checking access...</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center px-6 py-32 text-foreground">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Access denied</h1>
          <p className="mt-3 text-sm text-foreground-secondary">
            This page is restricted to program operators.
          </p>
        </div>
      </div>
    );
  }

  return (
    <PageShell
      title="Admin"
      subtitle={
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden
            className="inline-block h-2 w-2 rounded-full bg-success"
          />
          <span>Platform operational</span>
        </span>
      }
      maxWidth="6xl"
    >
      {/* Tab strip */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="flex flex-wrap gap-2 rounded-2xl border border-glass-border bg-glass-fill p-1.5 backdrop-blur-surface"
      >
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.key)}
              className={cn(
                "min-h-[40px] rounded-xl px-4 py-2 text-sm font-medium transition-colors",
                active
                  ? "border border-primary/40 bg-primary/10 text-foreground"
                  : "text-foreground-secondary hover:text-foreground",
              )}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <m.div
          key={tab}
          variants={slideUp}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={smoothTransition}
          className="mt-6"
        >
          {tab === "users" && (
            <UsersTab
              applications={applications}
              counts={counts}
              filter={filter}
              setFilter={setFilter}
              loading={appsLoading}
              builders={builders}
              buildersLoading={buildersLoading}
              onDecision={(id, d) => void handleDecision(id, d)}
              onSuspendBuilder={(b) => {
                const isSuspended = b.status === "suspended";
                setPendingDestructive({
                  title: isSuspended
                    ? `Reinstate ${b.name}?`
                    : `Suspend ${b.name}?`,
                  description: isSuspended
                    ? "They will be able to sign in again."
                    : "They will not be able to sign in until you reinstate their account.",
                  confirmLabel: isSuspended ? "Reinstate" : "Suspend",
                  destructive: !isSuspended,
                  run: () => suspendBuilder(b),
                });
              }}
              onDeleteBuilder={(b) =>
                setPendingDestructive({
                  title: `Delete ${b.name}?`,
                  description:
                    "This permanently removes the builder profile and all linked content.",
                  confirmLabel: "Delete builder",
                  destructive: true,
                  run: () => deleteBuilder(b),
                })
              }
            />
          )}

          {tab === "cohorts" && <CohortsTab />}

          {tab === "opportunities" && <OpportunitiesPanel />}

          {tab === "access" && (
            <AccessBoundariesTab
              builders={builders}
              buildersLoading={buildersLoading}
            />
          )}

          {tab === "vouches" && <VouchesTab />}

          {tab === "logs" && <LogsTab />}

          {tab === "crons" && <CronsTab />}
        </m.div>
      </AnimatePresence>

      <ConfirmDialog
        open={pendingDestructive !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingDestructive(null);
          }
        }}
        title={pendingDestructive?.title ?? ""}
        description={pendingDestructive?.description}
        confirmLabel={pendingDestructive?.confirmLabel}
        destructive={pendingDestructive?.destructive}
        loading={destructiveLoading}
        onConfirm={() => void onConfirmDestructive()}
      />
    </PageShell>
  );
}

// ─── Users tab ───────────────────────────────────────────────────────

interface UsersTabProps {
  applications: Application[];
  counts: { pending: number; accepted: number; rejected: number };
  filter: "all" | "pending" | "accepted" | "rejected";
  setFilter: (f: "all" | "pending" | "accepted" | "rejected") => void;
  loading: boolean;
  builders: BuilderItem[];
  buildersLoading: boolean;
  onDecision: (id: string, decision: "accepted" | "rejected") => void;
  onSuspendBuilder: (builder: BuilderItem) => void;
  onDeleteBuilder: (builder: BuilderItem) => void;
}

function UsersTab({
  applications,
  counts,
  filter,
  setFilter,
  loading,
  builders,
  buildersLoading,
  onDecision,
  onSuspendBuilder,
  onDeleteBuilder,
}: UsersTabProps) {
  return (
    <div className="space-y-6">
      {/* Counts */}
      <div className="grid grid-cols-3 gap-3">
        <CountTile label="Pending" value={counts.pending} tone="warning" />
        <CountTile label="Accepted" value={counts.accepted} tone="success" />
        <CountTile
          label="Rejected"
          value={counts.rejected}
          tone="destructive"
        />
      </div>

      {/* Builders table */}
      <section className="rounded-2xl border border-glass-border bg-glass-fill p-5 backdrop-blur-surface">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">Builders</h2>
          <span className="text-xs text-foreground-secondary">
            {builders.length} total
          </span>
        </div>

        {buildersLoading ? (
          <p className="py-8 text-center text-sm text-foreground-secondary">
            Loading...
          </p>
        ) : builders.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
            <Users
              size={32}
              strokeWidth={1.5}
              className="text-foreground-secondary"
              aria-hidden
            />
            <p className="text-sm text-foreground-secondary">No users yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead>
                <tr className="text-[11px] font-bold uppercase tracking-[1px] text-foreground-secondary">
                  <th className="py-2 pr-4">Handle</th>
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Track</th>
                  <th className="py-2 pr-4">Visibility</th>
                  <th className="py-2 pr-4">Vouches</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-0 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {builders.map((b) => (
                  <tr
                    key={b.uid}
                    className="border-t border-glass-border/60 transition-colors hover:bg-glass-fill-elevated/40"
                  >
                    <td className="py-3 pr-4">
                      <a
                        href={`/b/${b.handle}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[13px] font-medium text-primary hover:underline"
                      >
                        {b.handle}
                      </a>
                    </td>
                    <td className="py-3 pr-4 text-[13px] text-foreground">
                      {b.name}
                    </td>
                    <td className="py-3 pr-4 text-[13px] text-foreground-secondary">
                      {b.email}
                    </td>
                    <td className="py-3 pr-4">
                      <span className="inline-flex rounded-full bg-glass-fill-elevated px-2 py-0.5 text-[11px] font-medium text-foreground-secondary">
                        {b.track}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-[12px] text-foreground-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <LockKeyhole size={13} strokeWidth={1.5} />
                        {builderVisibilityLabel(b)}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-[12px] text-foreground-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <KeyRound size={13} strokeWidth={1.5} />
                        {builderVouchPolicy(b)}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-[12px] text-foreground-secondary">
                      {b.status ?? "active"}
                    </td>
                    <td className="py-3 pr-0">
                      <div className="flex items-center justify-end gap-1">
                        <IconAction
                          label={`Impersonate ${b.name}`}
                          onClick={() => toast("Impersonation not yet wired")}
                          icon={<UserCheck size={16} strokeWidth={1.5} />}
                        />
                        <IconAction
                          label={
                            b.status === "suspended"
                              ? `Reinstate ${b.name}`
                              : `Suspend ${b.name}`
                          }
                          onClick={() => onSuspendBuilder(b)}
                          icon={<Ban size={16} strokeWidth={1.5} />}
                          destructive
                        />
                        <IconAction
                          label={`Delete ${b.name}`}
                          onClick={() => onDeleteBuilder(b)}
                          icon={<Trash2 size={16} strokeWidth={1.5} />}
                          destructive
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Applications */}
      <section className="rounded-2xl border border-glass-border bg-glass-fill p-5 backdrop-blur-surface">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-foreground">
            Applications
          </h2>
          <div className="flex flex-wrap gap-2">
            {(["all", "pending", "accepted", "rejected"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cn(
                  "min-h-[36px] rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                  filter === f
                    ? "border border-primary/40 bg-primary/10 text-foreground"
                    : "border border-glass-border text-foreground-secondary hover:text-foreground",
                )}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p className="py-10 text-center text-sm text-foreground-secondary">
            Loading...
          </p>
        ) : applications.length === 0 ? (
          <p className="py-10 text-center text-sm text-foreground-secondary">
            No applications match this filter.
          </p>
        ) : (
          <div className="space-y-4">
            {applications.map((app) => (
              <ApplicationCard key={app.id} app={app} onDecision={onDecision} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function CountTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "warning" | "success" | "destructive";
}) {
  const toneClass =
    tone === "warning"
      ? "text-warning"
      : tone === "success"
        ? "text-success"
        : "text-destructive";
  return (
    <div className="rounded-2xl border border-glass-border bg-glass-fill-strong p-4 backdrop-blur-surface">
      <p className={cn("text-2xl font-bold", toneClass)}>{value}</p>
      <p className="mt-1 text-[11px] font-medium uppercase tracking-[1px] text-foreground-secondary">
        {label}
      </p>
    </div>
  );
}

function builderVisibilityLabel(builder: BuilderItem): string {
  if (builder.privacy === "link") {
    return "Link-only";
  }
  if (builder.privacy === "public") {
    return builder.showInDirectory === false ? "Public, unlisted" : "Public";
  }
  if (builder.privacy === "encrypted") {
    return "Encrypted";
  }
  return "Private";
}

function builderVouchPolicy(builder: BuilderItem): string {
  return builder.openTo?.includes("feedback") ? "Open" : "Approved only";
}

function IconAction({
  label,
  onClick,
  icon,
  destructive = false,
}: {
  label: string;
  onClick: () => void;
  icon: ReactNode;
  destructive?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-md text-foreground-secondary transition-colors",
        destructive
          ? "hover:bg-destructive/10 hover:text-destructive"
          : "hover:bg-glass-fill-elevated hover:text-foreground",
      )}
    >
      {icon}
    </button>
  );
}

// ─── Cohorts tab ─────────────────────────────────────────────────────

interface AdminCohort {
  id: string;
  chapterId: string;
  name: string;
  slug: string;
  status: "upcoming" | "active" | "completed";
  startDate: string;
  endDate: string;
  weeks: number;
  tracks: string[];
  builderIds: string[];
  podSize: number;
}

interface AdminChapter {
  id: string;
  name: string;
  city: string;
  region?: string | null;
  status: string;
  organizerUids: string[];
  stats?: {
    totalBuilders?: number;
    totalAlumni?: number;
  };
  cohorts: AdminCohort[];
}

function formatShortDate(value: string | null | undefined): string {
  if (!value) {
    return "Unset";
  }
  try {
    return new Date(value).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  } catch {
    return "Unset";
  }
}

function CohortsTab() {
  const [chapters, setChapters] = useState<AdminChapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const idToken = await getIdToken();
        if (!idToken) {
          setError("Not authenticated");
          return;
        }
        const res = await fetch("/api/admin/chapters", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as { chapters?: AdminChapter[] };
        setChapters(data.chapters ?? []);
      } catch (err) {
        logger.error("Failed to load admin/chapters:", err);
        setError("Failed to load cohorts");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const stats = useMemo(() => {
    const cohorts = chapters.flatMap((chapter) => chapter.cohorts);
    return {
      active: cohorts.filter((cohort) => cohort.status === "active").length,
      upcoming: cohorts.filter((cohort) => cohort.status === "upcoming").length,
      completed: cohorts.filter((cohort) => cohort.status === "completed")
        .length,
      builders: cohorts.reduce(
        (sum, cohort) => sum + cohort.builderIds.length,
        0,
      ),
    };
  }, [chapters]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <CountTile label="Active" value={stats.active} tone="success" />
        <CountTile label="Upcoming" value={stats.upcoming} tone="warning" />
        <CountTile
          label="Completed"
          value={stats.completed}
          tone="destructive"
        />
        <CountTile label="Builders" value={stats.builders} tone="success" />
      </div>

      <section className="rounded-2xl border border-glass-border bg-glass-fill p-5 backdrop-blur-surface">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-foreground">
            Chapter cohorts
          </h2>
          <span className="text-xs text-foreground-secondary">
            {loading ? "Loading..." : `${chapters.length} chapters`}
          </span>
        </div>

        {loading ? (
          <p className="py-10 text-center text-sm text-foreground-secondary">
            Loading...
          </p>
        ) : error ? (
          <p className="py-10 text-center text-sm text-destructive">{error}</p>
        ) : chapters.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
            <Users
              size={32}
              strokeWidth={1.5}
              className="text-foreground-secondary"
              aria-hidden
            />
            <p className="text-sm text-foreground-secondary">
              No chapters have been created yet.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {chapters.map((chapter) => (
              <div
                key={chapter.id}
                className="rounded-xl border border-glass-border bg-glass-fill-elevated p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-foreground">
                        {chapter.name}
                      </h3>
                      <Chip variant="default" size="sm" animated={false}>
                        {chapter.status}
                      </Chip>
                    </div>
                    <p className="mt-1 text-xs text-foreground-secondary">
                      {[chapter.city, chapter.region]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs text-foreground-secondary">
                    <span className="rounded-md bg-glass-fill px-2 py-1">
                      {chapter.organizerUids.length} organizers
                    </span>
                    <span className="rounded-md bg-glass-fill px-2 py-1">
                      {chapter.stats?.totalBuilders ?? 0} builders
                    </span>
                    <span className="rounded-md bg-glass-fill px-2 py-1">
                      {chapter.stats?.totalAlumni ?? 0} alumni
                    </span>
                  </div>
                </div>

                {chapter.cohorts.length === 0 ? (
                  <p className="mt-4 rounded-lg border border-glass-border bg-glass-fill px-3 py-3 text-sm text-foreground-secondary">
                    No cohorts attached to this chapter.
                  </p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left text-sm">
                      <thead>
                        <tr className="text-[11px] font-bold uppercase tracking-[1px] text-foreground-secondary">
                          <th className="py-2 pr-4">Cohort</th>
                          <th className="py-2 pr-4">Status</th>
                          <th className="py-2 pr-4">Dates</th>
                          <th className="py-2 pr-4">Tracks</th>
                          <th className="py-2 pr-4">Builders</th>
                          <th className="py-2 pr-0">Pods</th>
                        </tr>
                      </thead>
                      <tbody>
                        {chapter.cohorts.map((cohort) => (
                          <tr
                            key={cohort.id}
                            className="border-t border-glass-border/60"
                          >
                            <td className="py-3 pr-4">
                              <p className="font-medium text-foreground">
                                {cohort.name}
                              </p>
                              <p className="mt-0.5 text-xs text-foreground-secondary">
                                {cohort.slug}
                              </p>
                            </td>
                            <td className="py-3 pr-4">
                              <Chip
                                variant="default"
                                size="sm"
                                animated={false}
                              >
                                {cohort.status}
                              </Chip>
                            </td>
                            <td className="py-3 pr-4 text-xs text-foreground-secondary">
                              {formatShortDate(cohort.startDate)} to{" "}
                              {formatShortDate(cohort.endDate)}
                            </td>
                            <td className="py-3 pr-4 text-xs text-foreground-secondary">
                              {cohort.tracks.join(", ")}
                            </td>
                            <td className="py-3 pr-4 text-xs text-foreground-secondary">
                              {cohort.builderIds.length}
                            </td>
                            <td className="py-3 pr-0 text-xs text-foreground-secondary">
                              {cohort.podSize}-person pods
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// ─── Access boundaries tab ───────────────────────────────────────────

function AccessBoundariesTab({
  builders,
  buildersLoading,
}: {
  builders: BuilderItem[];
  buildersLoading: boolean;
}) {
  const stats = useMemo(
    () => ({
      publicProfiles: builders.filter((b) => b.privacy === "public").length,
      linkOnlyProfiles: builders.filter((b) => b.privacy === "link").length,
      privateProfiles: builders.filter(
        (b) =>
          !b.privacy || b.privacy === "private" || b.privacy === "encrypted",
      ).length,
      openVouches: builders.filter((b) => b.openTo?.includes("feedback"))
        .length,
    }),
    [builders],
  );

  const boundaryRows = [
    {
      title: "Owner",
      icon: <UserCheck size={18} strokeWidth={1.5} />,
      detail:
        "Can edit their account, profile, visibility, vouch policy, collaborator invites, integrations, and deletion flow.",
    },
    {
      title: "Collaborator",
      icon: <Users size={18} strokeWidth={1.5} />,
      detail:
        "Project-scoped access only. Collaborators do not receive account ownership or settings access.",
    },
    {
      title: "Public viewer",
      icon: <Eye size={18} strokeWidth={1.5} />,
      detail:
        "Can view published public or link-only projects according to the builder and project visibility settings.",
    },
    {
      title: "Admin operator",
      icon: <ShieldCheck size={18} strokeWidth={1.5} />,
      detail:
        "Can review applications, moderate builders and vouches, inspect logs, and run operational jobs from this admin surface.",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <CountTile label="Public" value={stats.publicProfiles} tone="success" />
        <CountTile
          label="Link-only"
          value={stats.linkOnlyProfiles}
          tone="warning"
        />
        <CountTile
          label="Private"
          value={stats.privateProfiles}
          tone="destructive"
        />
        <CountTile
          label="Open vouches"
          value={stats.openVouches}
          tone="success"
        />
      </div>

      <section className="rounded-2xl border border-glass-border bg-glass-fill p-5 backdrop-blur-surface">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">
            Access boundaries
          </h2>
          <span className="text-xs text-foreground-secondary">
            Explicit role limits
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {boundaryRows.map((row) => (
            <div
              key={row.title}
              className="rounded-xl border border-glass-border bg-glass-fill-elevated p-4"
            >
              <div className="flex items-center gap-2 text-foreground">
                <span className="text-foreground-secondary">{row.icon}</span>
                <h3 className="text-sm font-semibold">{row.title}</h3>
              </div>
              <p className="mt-2 text-sm leading-6 text-foreground-secondary">
                {row.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-glass-border bg-glass-fill p-5 backdrop-blur-surface">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">
            Builder access states
          </h2>
          <span className="text-xs text-foreground-secondary">
            {buildersLoading ? "Loading..." : `${builders.length} builders`}
          </span>
        </div>
        {buildersLoading ? (
          <p className="py-8 text-center text-sm text-foreground-secondary">
            Loading...
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {builders.map((builder) => (
              <div
                key={builder.uid}
                className="rounded-xl border border-glass-border bg-glass-fill-elevated px-4 py-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      @{builder.handle}
                    </p>
                    <p className="mt-0.5 text-xs text-foreground-secondary">
                      {builder.email}
                    </p>
                  </div>
                  <Chip variant="default" size="sm" animated={false}>
                    {builder.status ?? "active"}
                  </Chip>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-xs text-foreground-secondary">
                  <span className="rounded-md bg-glass-fill px-2 py-1">
                    {builderVisibilityLabel(builder)}
                  </span>
                  <span className="rounded-md bg-glass-fill px-2 py-1">
                    Vouches: {builderVouchPolicy(builder)}
                  </span>
                  <span className="rounded-md bg-glass-fill px-2 py-1">
                    Work log{" "}
                    {builder.logVisible === false ? "hidden" : "visible"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// ─── Vouches tab ──────────────────────────────────────────────────────

interface AdminVouch {
  id: string;
  builderId: string | null;
  builderHandle: string | null;
  authorName: string | null;
  authorRole: string | null;
  text: string | null;
  visible: boolean;
  createdAt: string | null;
}

type VouchFilter = "all" | "visible" | "hidden";

function formatTimestamp(iso: string | null): string {
  if (!iso) {
    return "";
  }
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function VouchesTab() {
  const [vouches, setVouches] = useState<AdminVouch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<VouchFilter>("all");
  const [pending, setPending] = useState<Set<string>>(new Set());

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const idToken = await getIdToken();
        if (!idToken) {
          setError("Not authenticated");
          return;
        }
        const res = await fetch("/api/admin/vouches", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = (await res.json()) as {
          ok: boolean;
          data?: { vouches: AdminVouch[] };
        };
        setVouches(json.data?.vouches ?? []);
      } catch (err) {
        logger.error("Failed to load admin/vouches:", err);
        setError("Failed to load vouches");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const toggleVisibility = async (vouch: AdminVouch) => {
    const nextVisible = !vouch.visible;
    // Optimistic update
    setVouches((prev) =>
      prev.map((v) => (v.id === vouch.id ? { ...v, visible: nextVisible } : v)),
    );
    setPending((prev) => new Set(prev).add(vouch.id));
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        throw new Error("Not authenticated");
      }
      const res = await fetch(`/api/admin/vouches/${vouch.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ visible: nextVisible }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      toast.success(nextVisible ? "Vouch shown" : "Vouch hidden");
    } catch (err) {
      logger.error("Failed to update vouch visibility:", err);
      // Revert
      setVouches((prev) =>
        prev.map((v) =>
          v.id === vouch.id ? { ...v, visible: vouch.visible } : v,
        ),
      );
      toast.error("Something went wrong. Please try again.");
    } finally {
      setPending((prev) => {
        const next = new Set(prev);
        next.delete(vouch.id);
        return next;
      });
    }
  };

  const filtered = useMemo(() => {
    if (filter === "visible") {
      return vouches.filter((v) => v.visible);
    }
    if (filter === "hidden") {
      return vouches.filter((v) => !v.visible);
    }
    return vouches;
  }, [vouches, filter]);

  return (
    <section className="rounded-2xl border border-glass-border bg-glass-fill p-5 backdrop-blur-surface">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-foreground">Vouches</h2>
        <div className="flex flex-wrap gap-2">
          {(["all", "visible", "hidden"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "min-h-[36px] rounded-full px-3 py-1.5 text-xs font-medium capitalize transition-colors",
                filter === f
                  ? "border border-primary/40 bg-primary/10 text-foreground"
                  : "border border-glass-border text-foreground-secondary hover:text-foreground",
              )}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-foreground-secondary">
          Loading...
        </p>
      ) : error ? (
        <p className="py-10 text-center text-sm text-destructive">{error}</p>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
          <ShieldCheck
            size={32}
            strokeWidth={1.5}
            className="text-foreground-secondary"
            aria-hidden
          />
          <p className="text-sm text-foreground-secondary">
            No vouches match this filter.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-glass-border/60">
          {filtered.map((v) => {
            const isPending = pending.has(v.id);
            return (
              <li
                key={v.id}
                className={cn(
                  "flex items-start gap-4 py-4",
                  !v.visible && "opacity-60",
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-foreground">
                      {v.authorName ?? "Unknown"}
                    </span>
                    {v.authorRole && (
                      <span className="text-xs text-foreground-secondary">
                        · {v.authorRole}
                      </span>
                    )}
                    {v.builderHandle && (
                      <Chip variant="default" size="sm" animated={false}>
                        for @{v.builderHandle}
                      </Chip>
                    )}
                  </div>
                  {v.text && (
                    <p className="mt-1.5 line-clamp-2 text-sm text-foreground-secondary">
                      {v.text}
                    </p>
                  )}
                  <p className="mt-1.5 text-xs text-foreground-secondary">
                    {formatTimestamp(v.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={v.visible ? "Hide vouch" : "Show vouch"}
                  title={v.visible ? "Hide vouch" : "Show vouch"}
                  disabled={isPending}
                  onClick={() => void toggleVisibility(v)}
                  className={cn(
                    "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-foreground-secondary transition-colors",
                    "hover:bg-glass-fill-elevated hover:text-foreground",
                    isPending && "cursor-not-allowed opacity-50",
                  )}
                >
                  {v.visible ? (
                    <Eye size={16} strokeWidth={1.5} />
                  ) : (
                    <EyeOff size={16} strokeWidth={1.5} />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// ─── Logs tab ─────────────────────────────────────────────────────────

interface AdminLog {
  id: string;
  category: string | null;
  level: string;
  message: string;
  createdAt: string | null;
}

type LogCategory = "auth" | "cron" | "webhook" | "error";

const LEVEL_COLORS: Record<string, string> = {
  error: "bg-destructive/15 text-destructive border-destructive/30",
  warn: "bg-warning/15 text-warning border-warning/30",
  warning: "bg-warning/15 text-warning border-warning/30",
  info: "bg-primary/15 text-primary border-primary/30",
  debug: "bg-glass-fill-elevated text-foreground-secondary border-glass-border",
};

function LogsTab() {
  const [logs, setLogs] = useState<AdminLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<LogCategory | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const idToken = await getIdToken();
        if (!idToken) {
          setError("Not authenticated");
          return;
        }
        const url = category
          ? `/api/admin/logs?category=${category}`
          : "/api/admin/logs";
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = (await res.json()) as {
          ok: boolean;
          data?: { logs: AdminLog[] };
        };
        setLogs(json.data?.logs ?? []);
      } catch (err) {
        logger.error("Failed to load admin/logs:", err);
        setError("Failed to load logs");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [category]);

  const categories: LogCategory[] = ["auth", "cron", "webhook", "error"];

  return (
    <section className="rounded-2xl border border-glass-border bg-glass-fill p-5 backdrop-blur-surface">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-foreground">
          Admin activity log
        </h2>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setCategory(null)}
            className={cn(
              "min-h-[36px] rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
              category === null
                ? "border border-primary/40 bg-primary/10 text-foreground"
                : "border border-glass-border text-foreground-secondary hover:text-foreground",
            )}
          >
            All
          </button>
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={cn(
                "min-h-[36px] rounded-full px-3 py-1.5 text-xs font-medium capitalize transition-colors",
                category === c
                  ? "border border-primary/40 bg-primary/10 text-foreground"
                  : "border border-glass-border text-foreground-secondary hover:text-foreground",
              )}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-foreground-secondary">
          Loading...
        </p>
      ) : error ? (
        <p className="py-10 text-center text-sm text-destructive">{error}</p>
      ) : logs.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
          <ScrollText
            size={32}
            strokeWidth={1.5}
            className="text-foreground-secondary"
            aria-hidden
          />
          <p className="text-sm text-foreground-secondary">
            No log entries match your filters.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-glass-border/60">
          {logs.map((log) => {
            const levelClass = LEVEL_COLORS[log.level] ?? LEVEL_COLORS["info"]!;
            return (
              <li
                key={log.id}
                className="flex items-start gap-3 py-2.5 text-sm"
              >
                <span
                  className={cn(
                    "inline-flex h-6 shrink-0 items-center rounded-md border px-2 text-[10px] font-bold uppercase tracking-wider",
                    levelClass,
                  )}
                >
                  {log.level}
                </span>
                {log.category && (
                  <Chip variant="default" size="sm" animated={false}>
                    {log.category}
                  </Chip>
                )}
                <p className="min-w-0 flex-1 truncate text-foreground">
                  {log.message}
                </p>
                <span className="shrink-0 text-xs text-foreground-secondary">
                  {formatTimestamp(log.createdAt)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// ─── Crons tab ────────────────────────────────────────────────────────

interface AdminCron {
  name: string;
  path: string;
  schedule: string;
  lastRun: string | null;
  lastStatus: "ok" | "error" | null;
}

function CronsTab() {
  const [crons, setCrons] = useState<AdminCron[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        setError("Not authenticated");
        return;
      }
      const res = await fetch("/api/admin/crons", {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as {
        ok: boolean;
        data?: { crons: AdminCron[] };
      };
      setCrons(json.data?.crons ?? []);
    } catch (err) {
      logger.error("Failed to load admin/crons:", err);
      setError("Failed to load crons");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const runNow = async (name: string) => {
    setRunning((prev) => new Set(prev).add(name));
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        throw new Error("Not authenticated");
      }
      const res = await fetch(`/api/admin/crons/${name}/run`, {
        method: "POST",
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      toast.success(`Ran ${name}`);
      await load();
    } catch (err) {
      logger.error(`Failed to run cron ${name}:`, err);
      toast.error("Cron run failed.");
    } finally {
      setRunning((prev) => {
        const next = new Set(prev);
        next.delete(name);
        return next;
      });
    }
  };

  return (
    <section className="rounded-2xl border border-glass-border bg-glass-fill p-5 backdrop-blur-surface">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold text-foreground">Cron jobs</h2>
        <span className="text-xs text-foreground-secondary">
          {crons.length} registered
        </span>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-foreground-secondary">
          Loading...
        </p>
      ) : error ? (
        <p className="py-10 text-center text-sm text-destructive">{error}</p>
      ) : crons.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
          <ScrollText
            size={32}
            strokeWidth={1.5}
            className="text-foreground-secondary"
            aria-hidden
          />
          <p className="text-sm text-foreground-secondary">
            No cron jobs registered.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-glass-border/60">
          {crons.map((c) => {
            const isRunning = running.has(c.name);
            const dotStatus =
              c.lastStatus === "ok"
                ? "online"
                : c.lastStatus === "error"
                  ? "busy"
                  : "offline";
            return (
              <li
                key={c.name}
                className="flex flex-wrap items-center gap-3 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-foreground">
                      {c.name}
                    </span>
                    <Chip variant="default" size="sm" animated={false}>
                      {c.schedule}
                    </Chip>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-foreground-secondary">
                    <span className="inline-flex items-center gap-1.5">
                      <StatusDot status={dotStatus} size="sm" />
                      <span>
                        {c.lastRun
                          ? `Last run ${formatTimestamp(c.lastRun)}`
                          : "Never run"}
                        {c.lastStatus ? ` · ${c.lastStatus}` : ""}
                      </span>
                    </span>
                    <span className="text-foreground-tertiary">{c.path}</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => void runNow(c.name)}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-md border border-glass-border px-3 text-xs font-medium text-foreground-secondary transition-colors",
                    "hover:bg-glass-fill-elevated hover:text-foreground",
                    isRunning && "cursor-not-allowed opacity-50",
                  )}
                >
                  <Play size={14} strokeWidth={1.5} />
                  {isRunning ? "Running..." : "Run now"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
