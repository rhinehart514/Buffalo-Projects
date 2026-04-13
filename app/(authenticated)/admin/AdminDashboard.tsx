"use client";

import { AnimatePresence, m } from "framer-motion";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { ApplicationCard } from "./components/ApplicationCard";
import { CohortsPanel } from "./components/CohortsPanel";
import { OpportunitiesPanel } from "./components/OpportunitiesPanel";
import { OrgsPanel } from "./components/OrgsPanel";
import type { Application, BuilderItem, Tab } from "./types";

import { PageShell } from "@/components/page-shell";
import {
  dashboardStagger,
  slideUp,
  smoothTransition,
  staggerItem,
} from "@/lib/animations";
import { getIdToken } from "@/lib/getIdToken";
import { useAuthStore } from "@/stores/authStore";

export function AdminDashboard() {
  const { user } = useAuthStore();
  const [tab, setTab] = useState<Tab>("applications");
  const [applications, setApplications] = useState<Application[]>([]);
  const [builders, setBuilders] = useState<BuilderItem[]>([]);
  const [buildersLoading, setBuildersLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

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
  const [filter, setFilter] = useState<
    "all" | "pending" | "accepted" | "rejected"
  >("pending");
  const [allApplications, setAllApplications] = useState<Application[]>([]);

  useEffect(() => {
    if (!user) {
      setAllApplications([]);
      return;
    }

    const loadAll = async () => {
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
        /* counts will show 0 — acceptable */
      }
    };
    void loadAll();
  }, [user]);

  useEffect(() => {
    if (!user) {
      setApplications([]);
      setLoading(false);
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
          headers: {
            Authorization: `Bearer ${idToken}`,
          },
        });
        if (res.ok) {
          const data = (await res.json()) as {
            applications?: Application[];
          };
          setApplications(data.applications ?? []);
        }
      } catch (err) {
        console.error("Failed to admin/applications:", err);
        toast.error("Something went wrong. Please try again.");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [filter, user]);

  useEffect(() => {
    if (tab !== "builders") {
      return;
    }
    const load = async () => {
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
        console.error("Failed to getIdToken:", err);
        toast.error("Something went wrong. Please try again.");
      } finally {
        setBuildersLoading(false);
      }
    };
    void load();
  }, [tab]);

  const [pendingAction, setPendingAction] = useState<{
    id: string;
    action: string;
  } | null>(null);

  const handleDecision = async (
    appId: string,
    decision: "accepted" | "rejected",
  ) => {
    const key = `${appId}-${decision}`;
    if (pendingAction?.id !== key) {
      setPendingAction({ id: key, action: decision });
      toast(
        `${decision === "accepted" ? "Accept" : "Reject"} this application? Click again to confirm.`,
      );
      return;
    }
    setPendingAction(null);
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
      }
    } catch (err) {
      console.error("Failed to operation:", err);
      toast.error("Something went wrong. Please try again.");
    }
  };

  const counts = {
    pending: allApplications.filter((a) => a.status === "pending").length,
    accepted: allApplications.filter((a) => a.status === "accepted").length,
    rejected: allApplications.filter((a) => a.status === "rejected").length,
  };

  if (isAdmin === null) {
    return (
      <div className="flex items-center justify-center px-6 py-32 text-foreground">
        <p className="text-sm text-muted-foreground">Checking access...</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center px-6 py-32 text-foreground">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Access Denied</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            This page is restricted to program operators.
          </p>
        </div>
      </div>
    );
  }

  return (
    <PageShell title="Buffalo Projects" subtitle="Admin panel" maxWidth="5xl">
      <div
        role="tablist"
        className="flex gap-0.5 sm:gap-1 border-b border-border overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0"
      >
        {(
          [
            "applications",
            "builders",
            "cohorts",
            "opportunities",
            "orgs",
          ] as const
        ).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`shrink-0 px-3 sm:px-4 py-3 text-xs sm:text-sm transition-colors ${
              tab === t
                ? "border-b-2 border-primary text-foreground"
                : "text-muted-foreground hover:text-muted-foreground"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {tab === "applications" && (
          <m.div
            key="applications"
            variants={slideUp}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={smoothTransition}
          >
            <m.div
              variants={dashboardStagger}
              initial="initial"
              animate="animate"
              className="mt-8 grid grid-cols-3 gap-2 sm:gap-4"
            >
              <m.div
                variants={staggerItem}
                className="border border-border p-3 sm:p-4"
              >
                <p className="text-xl sm:text-2xl font-bold text-yellow-400">
                  {counts.pending}
                </p>
                <p className="text-[10px] sm:text-xs uppercase tracking-[0.15em] text-muted-foreground">
                  pending
                </p>
              </m.div>
              <m.div
                variants={staggerItem}
                className="border border-border p-3 sm:p-4"
              >
                <p className="text-xl sm:text-2xl font-bold text-green-400">
                  {counts.accepted}
                </p>
                <p className="text-[10px] sm:text-xs uppercase tracking-[0.15em] text-muted-foreground">
                  accepted
                </p>
              </m.div>
              <m.div
                variants={staggerItem}
                className="border border-border p-3 sm:p-4"
              >
                <p className="text-xl sm:text-2xl font-bold text-red-400">
                  {counts.rejected}
                </p>
                <p className="text-[10px] sm:text-xs uppercase tracking-[0.15em] text-muted-foreground">
                  rejected
                </p>
              </m.div>
            </m.div>

            <div className="mt-6 flex flex-wrap gap-2">
              {(["all", "pending", "accepted", "rejected"] as const).map(
                (f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`px-3 py-2 text-xs transition-all min-h-[44px] ${
                      filter === f
                        ? "bg-secondary text-foreground"
                        : "text-muted-foreground hover:text-muted-foreground"
                    }`}
                  >
                    {f}
                  </button>
                ),
              )}
            </div>

            <div className="mt-6 space-y-4">
              {loading ? (
                <p className="py-10 text-center text-muted-foreground">
                  Loading...
                </p>
              ) : applications.length === 0 ? (
                <p className="py-10 text-center text-muted-foreground">
                  No applications yet.
                </p>
              ) : (
                applications.map((app) => (
                  <ApplicationCard
                    key={app.id}
                    app={app}
                    onDecision={(id, d) => void handleDecision(id, d)}
                  />
                ))
              )}
            </div>
          </m.div>
        )}

        {tab === "builders" && (
          <m.div
            key="builders"
            variants={slideUp}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={smoothTransition}
            className="mt-8 space-y-4"
          >
            <p className="text-sm text-muted-foreground">
              {builders.length} builder{builders.length === 1 ? "" : "s"}
            </p>
            {buildersLoading ? (
              <p className="py-10 text-center text-muted-foreground">
                Loading...
              </p>
            ) : builders.length === 0 ? (
              <p className="py-10 text-center text-muted-foreground">
                No builders yet.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {builders.map((b) => (
                  <a
                    key={b.uid}
                    href={`/b/${b.handle}`}
                    className="block border border-border p-5 transition-colors hover:border-border"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-base font-semibold text-foreground">
                          {b.name}
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          {b.email}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                          {b.track}
                        </span>
                        <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                          {b.mode}
                        </span>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      {b.currentWeek && <span>week {b.currentWeek}</span>}
                      <span>{b.status ?? "active"}</span>
                    </div>
                    {b.projectTitle && (
                      <p className="mt-2 text-xs text-muted-foreground truncate">
                        {b.projectTitle}
                      </p>
                    )}
                  </a>
                ))}
              </div>
            )}
          </m.div>
        )}

        {tab === "cohorts" && (
          <m.div
            key="cohorts"
            variants={slideUp}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={smoothTransition}
          >
            <CohortsPanel />
          </m.div>
        )}

        {tab === "opportunities" && (
          <m.div
            key="opportunities"
            variants={slideUp}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={smoothTransition}
          >
            <OpportunitiesPanel />
          </m.div>
        )}

        {tab === "orgs" && (
          <m.div
            key="orgs"
            variants={slideUp}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={smoothTransition}
          >
            <OrgsPanel />
          </m.div>
        )}
      </AnimatePresence>
    </PageShell>
  );
}
