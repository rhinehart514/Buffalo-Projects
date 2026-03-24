"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";

interface Application {
  id: string;
  name: string;
  email: string;
  school?: string;
  track: string;
  diagnostics: {
    hasIdea: boolean | null;
    talkedToUsers: boolean | null;
    hasProduct: boolean | null;
    hasRealUsers: boolean | null;
  };
  whatToBuild?: string;
  startupStatus?: string;
  whyBuffaloProjects: string;
  heardAbout?: string;
  status: "pending" | "accepted" | "rejected";
  inviteStatus?: "sent" | "claimed";
  submittedAt: string;
  score?: number;
}

type Tab =
  | "applications"
  | "info-sessions"
  | "mentors"
  | "builders"
  | "pods"
  | "opportunities";

interface BuilderItem {
  uid: string;
  name: string;
  handle: string;
  email: string;
  track: string;
  role: string;
  mode: string;
  podId?: string;
  currentWeek?: number;
  status?: string;
  tags: string[];
  projectTitle: string;
}

interface PodItem {
  id: string;
  name: string;
  leadId: string;
  memberIds: string[];
  cohort: string;
}

interface OpportunityItem {
  id: string;
  title: string;
  description: string;
  organization: string;
  type: string;
  tags: string[];
  deadline?: string;
  link: string;
  active: boolean;
}

interface InfoSessionSignup {
  id: string;
  name: string;
  email: string;
  interest?: string;
  submittedAt: string;
}

interface Mentor {
  id: string;
  name: string;
  email: string;
  expertise?: string;
  contributionTypes?: string[];
  submittedAt: string;
}

function ApplicationCard({
  app,
  onDecision,
}: {
  app: Application;
  onDecision: (id: string, decision: "accepted" | "rejected") => void;
}) {
  const diagScore = [
    app.diagnostics.hasIdea,
    app.diagnostics.talkedToUsers,
    app.diagnostics.hasProduct,
    app.diagnostics.hasRealUsers,
  ].filter(Boolean).length;

  return (
    <div className="border border-border p-6">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-lg font-semibold text-foreground">{app.name}</h3>
          <p className="text-sm text-muted-foreground">
            {app.email} · {app.school || "no school"} ·{" "}
            <span className="text-[#3B82F6]">{app.track}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            diag: {diagScore}/4
          </span>
          {app.status === "pending" ? (
            <>
              <button
                onClick={() => onDecision(app.id, "accepted")}
                className="rounded bg-green-600 px-3 py-1 text-xs text-foreground hover:bg-green-500"
              >
                accept
              </button>
              <button
                onClick={() => onDecision(app.id, "rejected")}
                className="rounded bg-red-600/50 px-3 py-1 text-xs text-foreground hover:bg-red-500"
              >
                reject
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <span
                className={`text-xs ${app.status === "accepted" ? "text-green-400" : "text-red-400"}`}
              >
                {app.status}
              </span>
              {app.status === "accepted" && app.inviteStatus && (
                <span
                  className={`text-xs px-2 py-0.5 rounded ${
                    app.inviteStatus === "claimed"
                      ? "bg-primary/20 text-primary"
                      : "bg-yellow-500/20 text-yellow-400"
                  }`}
                >
                  {app.inviteStatus === "claimed" ? "joined" : "invite sent"}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {app.track === "builder" && app.whatToBuild && (
          <div>
            <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">
              wants to build
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {app.whatToBuild}
            </p>
          </div>
        )}
        {app.track === "operator" && app.startupStatus && (
          <div>
            <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">
              startup status
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {app.startupStatus}
            </p>
          </div>
        )}
        <div>
          <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">
            why buffalo projects
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {app.whyBuffaloProjects}
          </p>
        </div>
      </div>

      <div className="mt-4 flex gap-4 text-xs text-muted-foreground">
        <span>idea: {app.diagnostics.hasIdea ? "✓" : "✗"}</span>
        <span>users: {app.diagnostics.talkedToUsers ? "✓" : "✗"}</span>
        <span>product: {app.diagnostics.hasProduct ? "✓" : "✗"}</span>
        <span>real users: {app.diagnostics.hasRealUsers ? "✓" : "✗"}</span>
      </div>
    </div>
  );
}

const ADMIN_EMAILS = ["laney@buffaloprojects.com", "laneyfraass@gmail.com"];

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
  const isAdmin = !!user && ADMIN_EMAILS.includes(user.email ?? "");
  const [filter, setFilter] = useState<
    "all" | "pending" | "accepted" | "rejected"
  >("pending");
  const [allApplications, setAllApplications] = useState<Application[]>([]);

  useEffect(() => {
    const loadAll = async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          return;
        }
        const idToken = await currentUser.getIdToken();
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
        const { getAuth } = await import("firebase/auth");
        const firebaseAuth = getAuth();
        const currentUser = firebaseAuth.currentUser;
        if (!currentUser) {
          setApplications([]);
          return;
        }
        const idToken = await currentUser.getIdToken();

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
        const { getAuth } = await import("firebase/auth");
        const firebaseAuth = getAuth();
        const currentUser = firebaseAuth.currentUser;
        if (!currentUser) {
          return;
        }
        const idToken = await currentUser.getIdToken();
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
        const { getAuth } = await import("firebase/auth");
        const firebaseAuth = getAuth();
        const currentUser = firebaseAuth.currentUser;
        if (!currentUser) {
          return;
        }
        const idToken = await currentUser.getIdToken();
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
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          return;
        }
        const idToken = await currentUser.getIdToken();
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
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          return;
        }
        const idToken = await currentUser.getIdToken();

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
      const { getAuth } = await import("firebase/auth");
      const firebaseAuth = getAuth();
      const currentUser = firebaseAuth.currentUser;
      if (!currentUser) {
        return;
      }
      const idToken = await currentUser.getIdToken();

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
        <p className="text-xs uppercase tracking-[0.2em] text-[#3B82F6]">
          Admin
        </p>
        <h1 className="mt-4 text-3xl font-bold text-foreground">
          Buffalo Projects — Cohort 1
        </h1>

        <div className="mt-10 flex gap-1 border-b border-border">
          {(
            [
              "applications",
              "info-sessions",
              "mentors",
              "builders",
              "pods",
              "opportunities",
            ] as const
          ).map((t) => (
            <button
              key={t}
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
                        <span className="rounded-full bg-[#3B82F6]/10 px-2 py-0.5 text-[10px] font-medium text-[#3B82F6]">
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
      </div>
    </div>
  );
}

function PodsPanel({
  pods,
  builders,
  loading,
  onRefresh,
}: {
  pods: PodItem[];
  builders: BuilderItem[];
  loading: boolean;
  onRefresh: () => void;
}) {
  const [showForm, setShowForm] = useState(false);
  const [podName, setPodName] = useState("");
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    if (!podName.trim()) {
      return;
    }
    setCreating(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        return;
      }
      const idToken = await currentUser.getIdToken();

      const res = await fetch("/api/admin/pods", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: podName.trim(),
          leadId: currentUser.uid,
          memberIds: [],
        }),
      });

      if (res.ok) {
        setPodName("");
        setShowForm(false);
        onRefresh();
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setCreating(false);
    }
  };

  const getMemberMilestoneProgress = (memberId: string) => {
    const builder = builders.find((b) => b.uid === memberId);
    return builder?.currentWeek ?? 0;
  };

  if (loading) {
    return (
      <div className="mt-8 py-10 text-center text-muted-foreground">
        Loading...
      </div>
    );
  }

  return (
    <div className="mt-8 space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {pods.length} pod{pods.length === 1 ? "" : "s"}
        </p>
        <button
          onClick={() => setShowForm(!showForm)}
          className="rounded-full bg-primary px-4 py-2 text-xs font-medium text-foreground hover:brightness-110 transition-all"
        >
          {showForm ? "Cancel" : "+ Create pod"}
        </button>
      </div>

      {showForm && (
        <div className="border border-border p-6 space-y-4">
          <input
            placeholder="Pod name"
            value={podName}
            onChange={(e) => setPodName(e.target.value)}
            className="w-full border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
          />
          <button
            onClick={() => void handleCreate()}
            disabled={!podName.trim() || creating}
            className="rounded-full bg-primary px-6 py-2 text-sm font-medium text-foreground hover:brightness-110 transition-all disabled:opacity-30"
          >
            {creating ? "Creating..." : "Create"}
          </button>
        </div>
      )}

      {pods.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">No pods yet.</p>
      ) : (
        <div className="space-y-4">
          {pods.map((pod) => (
            <div key={pod.id} className="border border-border p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-semibold text-foreground">
                    {pod.name}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {pod.memberIds.length} member
                    {pod.memberIds.length === 1 ? "" : "s"}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground">
                  {pod.cohort}
                </span>
              </div>

              {pod.memberIds.length > 0 ? (
                <div className="mt-4 space-y-2">
                  {pod.memberIds.map((memberId) => {
                    const member = builders.find((b) => b.uid === memberId);
                    const week = getMemberMilestoneProgress(memberId);
                    return (
                      <div
                        key={memberId}
                        className="flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-foreground/70">
                            {member?.name ?? memberId}
                          </span>
                          {member?.track && (
                            <span className="text-[10px] text-[#3B82F6]">
                              {member.track}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((w) => (
                            <div
                              key={w}
                              className={`h-2 w-4 ${
                                w <= week ? "bg-[#3B82F6]" : "bg-secondary"
                              }`}
                            />
                          ))}
                          <span className="ml-2 text-[10px] text-muted-foreground">
                            {week}/5
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-4 text-xs text-foreground/30">
                  No members assigned yet.
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function OpportunitiesPanel() {
  const [opportunities, setOpportunities] = useState<OpportunityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    organization: "",
    type: "internship",
    tags: "",
    deadline: "",
    link: "",
  });

  const fetchOpportunities = async () => {
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        return;
      }
      const idToken = await currentUser.getIdToken();

      const res = await fetch("/api/admin/opportunities", {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { opportunities: OpportunityItem[] };
        setOpportunities(data.opportunities ?? []);
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchOpportunities();
  }, []);

  const handleCreate = async () => {
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        return;
      }
      const idToken = await currentUser.getIdToken();

      const res = await fetch("/api/admin/opportunities", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          tags: form.tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          deadline: form.deadline || undefined,
        }),
      });

      if (res.ok) {
        setForm({
          title: "",
          description: "",
          organization: "",
          type: "internship",
          tags: "",
          deadline: "",
          link: "",
        });
        setShowForm(false);
        await fetchOpportunities();
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    }
  };

  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    if (pendingDelete !== id) {
      setPendingDelete(id);
      toast("Delete this opportunity? Click again to confirm.");
      return;
    }
    setPendingDelete(null);
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        return;
      }
      const idToken = await currentUser.getIdToken();

      await fetch(`/api/admin/opportunities/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${idToken}` },
      });
      await fetchOpportunities();
    } catch {
      toast.error("Something went wrong. Please try again.");
    }
  };

  if (loading) {
    return (
      <div className="mt-8 py-10 text-center text-muted-foreground">
        Loading...
      </div>
    );
  }

  return (
    <div className="mt-8 space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {opportunities.length} opportunit
          {opportunities.length === 1 ? "y" : "ies"}
        </p>
        <button
          onClick={() => setShowForm(!showForm)}
          className="rounded-full bg-primary px-4 py-2 text-xs font-medium text-foreground hover:brightness-110 transition-all"
        >
          {showForm ? "Cancel" : "+ Add opportunity"}
        </button>
      </div>

      {showForm && (
        <div className="border border-border p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <input
              placeholder="Title"
              value={form.title}
              onChange={(e) =>
                setForm((f) => ({ ...f, title: e.target.value }))
              }
              className="col-span-2 border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
            <input
              placeholder="Organization"
              value={form.organization}
              onChange={(e) =>
                setForm((f) => ({ ...f, organization: e.target.value }))
              }
              className="border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
            <select
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              className="border border-border bg-transparent px-3 py-2 text-sm text-foreground"
            >
              {[
                "internship",
                "job",
                "grant",
                "mentorship",
                "event",
                "resource",
                "collaboration",
              ].map((t) => (
                <option key={t} value={t} className="bg-background">
                  {t}
                </option>
              ))}
            </select>
            <textarea
              placeholder="Description"
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              className="col-span-2 border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
              rows={2}
            />
            <input
              placeholder="Tags (comma-separated)"
              value={form.tags}
              onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
              className="border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
            <input
              placeholder="Deadline (e.g. April 15)"
              value={form.deadline}
              onChange={(e) =>
                setForm((f) => ({ ...f, deadline: e.target.value }))
              }
              className="border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
            <input
              placeholder="Link (https://...)"
              value={form.link}
              onChange={(e) => setForm((f) => ({ ...f, link: e.target.value }))}
              className="col-span-2 border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
          </div>
          <button
            onClick={() => void handleCreate()}
            disabled={!form.title || !form.organization || !form.link}
            className="rounded-full bg-primary px-6 py-2 text-sm font-medium text-foreground hover:brightness-110 transition-all disabled:opacity-30"
          >
            Create
          </button>
        </div>
      )}

      <div className="space-y-3">
        {opportunities.map((opp) => (
          <div
            key={opp.id}
            className="flex items-start justify-between border border-border p-4"
          >
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-foreground">
                  {opp.title}
                </span>
                <span className="text-[10px] text-muted-foreground uppercase">
                  {opp.type}
                </span>
                {!opp.active && (
                  <span className="text-[10px] text-red-400">inactive</span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {opp.organization}
                {opp.deadline ? ` · Due ${opp.deadline}` : ""}
              </p>
              {opp.tags.length > 0 && (
                <div className="mt-1 flex gap-1">
                  {opp.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[10px] text-muted-foreground bg-secondary px-1.5 py-0.5 rounded"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <button
              onClick={() => void handleDelete(opp.id)}
              className={`text-xs transition-colors ml-4 ${pendingDelete === opp.id ? "text-red-400 font-medium" : "text-red-400/50 hover:text-red-400"}`}
            >
              {pendingDelete === opp.id ? "Confirm delete" : "Delete"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
