"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { ApplicationCard } from "./components/ApplicationCard";
import { OpportunitiesPanel } from "./components/OpportunitiesPanel";
import { OrgsPanel } from "./components/OrgsPanel";
import { PodsPanel } from "./components/PodsPanel";
import type {
  Application,
  BuilderItem,
  InfoSessionSignup,
  Mentor,
  PodItem,
  Tab,
} from "./types";

import { getIdToken } from "@/lib/getIdToken";
import { useAuthStore } from "@/stores/authStore";

export function AdminDashboard() {
  const { user } = useAuthStore();
  const [tab, setTab] = useState<Tab>("applications");
  const [applications, setApplications] = useState<Application[]>([]);
  const [infoSignups, setInfoSignups] = useState<InfoSessionSignup[]>([]);
  const [mentors, setMentors] = useState<Mentor[]>([]);
  const [builders, setBuilders] = useState<BuilderItem[]>([]);
  const [buildersLoading, setBuildersLoading] = useState(false);
  const [pods, setPods] = useState<PodItem[]>([]);
  const [podsLoading, setPodsLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  useEffect(() => {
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
      } catch {
        setIsAdmin(false);
      }
    };
    if (user) {
      void checkAdmin();
    }
  }, [user]);
  const [filter, setFilter] = useState<
    "all" | "pending" | "accepted" | "rejected"
  >("pending");
  const [allApplications, setAllApplications] = useState<Application[]>([]);

  useEffect(() => {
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
      } catch {
        /* counts will show 0 — acceptable */
      }
    };
    if (user) {
      void loadAll();
    }
  }, [user]);

  useEffect(() => {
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
      } catch {
        toast.error("Something went wrong. Please try again.");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [filter, user]);

  useEffect(() => {
    if (tab !== "info-sessions") {
      return;
    }
    const load = async () => {
      try {
        const idToken = await getIdToken();
        if (!idToken) {
          return;
        }
        const res = await fetch("/api/admin/info-sessions", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { signups?: InfoSessionSignup[] };
          setInfoSignups(data.signups ?? []);
        }
      } catch {
        toast.error("Something went wrong. Please try again.");
      }
    };
    void load();
  }, [tab]);

  useEffect(() => {
    if (tab !== "mentors") {
      return;
    }
    const load = async () => {
      try {
        const idToken = await getIdToken();
        if (!idToken) {
          return;
        }
        const res = await fetch("/api/admin/mentors", {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (res.ok) {
          const data = (await res.json()) as { mentors?: Mentor[] };
          setMentors(data.mentors ?? []);
        }
      } catch {
        toast.error("Something went wrong. Please try again.");
      }
    };
    void load();
  }, [tab]);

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
      } catch {
        toast.error("Something went wrong. Please try again.");
      } finally {
        setBuildersLoading(false);
      }
    };
    void load();
  }, [tab]);

  useEffect(() => {
    if (tab !== "pods") {
      return;
    }
    const load = async () => {
      setPodsLoading(true);
      try {
        const idToken = await getIdToken();
        if (!idToken) {
          return;
        }

        const [podsRes, buildersRes] = await Promise.all([
          fetch("/api/admin/pods", {
            headers: { Authorization: `Bearer ${idToken}` },
          }),
          fetch("/api/admin/builders", {
            headers: { Authorization: `Bearer ${idToken}` },
          }),
        ]);

        if (podsRes.ok) {
          const podsData = (await podsRes.json()) as PodItem[];
          setPods(podsData);
        }
        if (buildersRes.ok) {
          const buildersData = (await buildersRes.json()) as BuilderItem[];
          setBuilders(buildersData);
        }
      } catch {
        toast.error("Something went wrong. Please try again.");
      } finally {
        setPodsLoading(false);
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
    } catch {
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
    <div className="px-6 pt-12 pb-20 md:px-16 lg:px-24">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs uppercase tracking-[0.2em] text-primary">Admin</p>
        <h1 className="mt-4 text-3xl font-bold text-foreground">
          Buffalo Projects — Cohort 1
        </h1>

        <div role="tablist" className="mt-10 flex gap-1 border-b border-border">
          {(
            [
              "applications",
              "info-sessions",
              "mentors",
              "builders",
              "pods",
              "opportunities",
              "orgs",
            ] as const
          ).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`px-4 py-3 text-sm transition-colors ${
                tab === t
                  ? "border-b-2 border-primary text-foreground"
                  : "text-muted-foreground hover:text-muted-foreground"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === "applications" && (
          <>
            <div className="mt-8 grid grid-cols-3 gap-4">
              <div className="border border-border p-4">
                <p className="text-2xl font-bold text-yellow-400">
                  {counts.pending}
                </p>
                <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">
                  pending
                </p>
              </div>
              <div className="border border-border p-4">
                <p className="text-2xl font-bold text-green-400">
                  {counts.accepted}
                </p>
                <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">
                  accepted
                </p>
              </div>
              <div className="border border-border p-4">
                <p className="text-2xl font-bold text-red-400">
                  {counts.rejected}
                </p>
                <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">
                  rejected
                </p>
              </div>
            </div>

            <div className="mt-6 flex gap-2">
              {(["all", "pending", "accepted", "rejected"] as const).map(
                (f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`px-3 py-1 text-xs transition-all ${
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
          </>
        )}

        {tab === "info-sessions" && (
          <div className="mt-8 space-y-4">
            <p className="text-sm text-muted-foreground">
              {infoSignups.length} signups
            </p>
            {infoSignups.length === 0 ? (
              <p className="py-10 text-center text-muted-foreground">
                No info session signups yet.
              </p>
            ) : (
              infoSignups.map((s) => (
                <div key={s.id} className="border border-border p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-base font-semibold text-foreground">
                        {s.name}
                      </h3>
                      <p className="text-sm text-muted-foreground">{s.email}</p>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {s.submittedAt
                        ? new Date(s.submittedAt).toLocaleDateString()
                        : "—"}
                    </span>
                  </div>
                  {s.interest && (
                    <div className="mt-3">
                      <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">
                        interest
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {s.interest}
                      </p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === "mentors" && (
          <div className="mt-8 space-y-4">
            <p className="text-sm text-muted-foreground">
              {mentors.length} mentors
            </p>
            {mentors.length === 0 ? (
              <p className="py-10 text-center text-muted-foreground">
                No mentor signups yet.
              </p>
            ) : (
              mentors.map((m) => (
                <div key={m.id} className="border border-border p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-base font-semibold text-foreground">
                        {m.name}
                      </h3>
                      <p className="text-sm text-muted-foreground">{m.email}</p>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {m.submittedAt
                        ? new Date(m.submittedAt).toLocaleDateString()
                        : "—"}
                    </span>
                  </div>
                  {m.expertise && (
                    <div className="mt-3">
                      <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">
                        expertise
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {m.expertise}
                      </p>
                    </div>
                  )}
                  {m.contributionTypes && m.contributionTypes.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {m.contributionTypes.map((ct) => (
                        <span
                          key={ct}
                          className="rounded-full bg-secondary px-3 py-1 text-xs text-muted-foreground"
                        >
                          {ct}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === "builders" && (
          <div className="mt-8 space-y-4">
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
                      {b.podId && (
                        <span>
                          pod:{" "}
                          {pods.find((p) => p.id === b.podId)?.name ?? b.podId}
                        </span>
                      )}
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
          </div>
        )}

        {tab === "pods" && (
          <PodsPanel
            pods={pods}
            builders={builders}
            loading={podsLoading}
            onRefresh={() => setTab("pods")}
          />
        )}

        {tab === "opportunities" && <OpportunitiesPanel />}

        {tab === "orgs" && <OrgsPanel />}
      </div>
    </div>
  );
}
