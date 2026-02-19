"use client";

import { useEffect, useState } from "react";

import { useAuthStore } from "@/stores/authStore";

/* ═══════════════════════════════════════════════════════════════
   TYPES
   ═══════════════════════════════════════════════════════════════ */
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

type Tab = "applications" | "info-sessions" | "mentors" | "builders" | "pods";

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

/* ═══════════════════════════════════════════════════════════════
   APPLICATION REVIEW CARD
   ═══════════════════════════════════════════════════════════════ */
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
    <div className="border border-white/5 p-6">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-lg font-semibold text-white">{app.name}</h3>
          <p className="text-sm text-white/30">
            {app.email} · {app.school || "no school"} ·{" "}
            <span className="text-[#3B82F6]">{app.track}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-white/20">diag: {diagScore}/4</span>
          {app.status === "pending" ? (
            <>
              <button
                onClick={() => onDecision(app.id, "accepted")}
                className="rounded bg-green-600 px-3 py-1 text-xs text-white hover:bg-green-500"
              >
                accept
              </button>
              <button
                onClick={() => onDecision(app.id, "rejected")}
                className="rounded bg-red-600/50 px-3 py-1 text-xs text-white hover:bg-red-500"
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
                      ? "bg-blue-500/20 text-blue-400"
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
            <p className="text-xs uppercase tracking-[0.15em] text-white/20">
              wants to build
            </p>
            <p className="mt-1 text-sm text-white/60">{app.whatToBuild}</p>
          </div>
        )}
        {app.track === "operator" && app.startupStatus && (
          <div>
            <p className="text-xs uppercase tracking-[0.15em] text-white/20">
              startup status
            </p>
            <p className="mt-1 text-sm text-white/60">{app.startupStatus}</p>
          </div>
        )}
        <div>
          <p className="text-xs uppercase tracking-[0.15em] text-white/20">
            why buffalo projects
          </p>
          <p className="mt-1 text-sm text-white/60">{app.whyBuffaloProjects}</p>
        </div>
      </div>

      <div className="mt-4 flex gap-4 text-xs text-white/20">
        <span>idea: {app.diagnostics.hasIdea ? "✓" : "✗"}</span>
        <span>users: {app.diagnostics.talkedToUsers ? "✓" : "✗"}</span>
        <span>product: {app.diagnostics.hasProduct ? "✓" : "✗"}</span>
        <span>real users: {app.diagnostics.hasRealUsers ? "✓" : "✗"}</span>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MAIN DASHBOARD
   ═══════════════════════════════════════════════════════════════ */
export function AdminDashboard() {
  const { user } = useAuthStore();
  const [tab, setTab] = useState<Tab>("applications");
  const [applications, setApplications] = useState<Application[]>([]);
  const [infoSignups, setInfoSignups] = useState<InfoSessionSignup[]>([]);
  const [mentors, setMentors] = useState<Mentor[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<
    "all" | "pending" | "accepted" | "rejected"
  >("pending");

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
        // fail silently
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [filter, user]);

  // Load info session signups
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
        // fail silently
      }
    };
    void load();
  }, [tab]);

  // Load mentors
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
        // fail silently
      }
    };
    void load();
  }, [tab]);

  const handleDecision = async (
    appId: string,
    decision: "accepted" | "rejected",
  ) => {
    try {
      // Get Firebase auth token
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
        setApplications((prev) =>
          prev.map((a) =>
            a.id === appId
              ? {
                  ...a,
                  status: decision,
                  ...(decision === "accepted"
                    ? { inviteStatus: "sent" as const }
                    : {}),
                }
              : a,
          ),
        );
      }
    } catch {
      // fail silently
    }
  };

  const counts = {
    pending: applications.filter((a) => a.status === "pending").length,
    accepted: applications.filter((a) => a.status === "accepted").length,
    rejected: applications.filter((a) => a.status === "rejected").length,
  };

  return (
    <div className="min-h-screen bg-black px-6 pt-28 pb-20 md:px-16 lg:px-24">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs uppercase tracking-[0.2em] text-[#3B82F6]">
          Admin
        </p>
        <h1 className="mt-4 text-3xl font-bold text-white">
          Buffalo Projects — Cohort 1
        </h1>

        {/* Tabs */}
        <div className="mt-10 flex gap-1 border-b border-white/5">
          {(
            [
              "applications",
              "info-sessions",
              "mentors",
              "builders",
              "pods",
            ] as const
          ).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-3 text-sm transition-colors ${
                tab === t
                  ? "border-b-2 border-[#3B82F6] text-white"
                  : "text-white/30 hover:text-white/60"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === "applications" && (
          <>
            {/* Stats */}
            <div className="mt-8 grid grid-cols-3 gap-4">
              <div className="border border-white/5 p-4">
                <p className="text-2xl font-bold text-yellow-400">
                  {counts.pending}
                </p>
                <p className="text-xs uppercase tracking-[0.15em] text-white/30">
                  pending
                </p>
              </div>
              <div className="border border-white/5 p-4">
                <p className="text-2xl font-bold text-green-400">
                  {counts.accepted}
                </p>
                <p className="text-xs uppercase tracking-[0.15em] text-white/30">
                  accepted
                </p>
              </div>
              <div className="border border-white/5 p-4">
                <p className="text-2xl font-bold text-red-400">
                  {counts.rejected}
                </p>
                <p className="text-xs uppercase tracking-[0.15em] text-white/30">
                  rejected
                </p>
              </div>
            </div>

            {/* Filter */}
            <div className="mt-6 flex gap-2">
              {(["all", "pending", "accepted", "rejected"] as const).map(
                (f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`px-3 py-1 text-xs transition-all ${
                      filter === f
                        ? "bg-white/10 text-white"
                        : "text-white/30 hover:text-white/60"
                    }`}
                  >
                    {f}
                  </button>
                ),
              )}
            </div>

            {/* Application list */}
            <div className="mt-6 space-y-4">
              {loading ? (
                <p className="py-10 text-center text-white/20">Loading...</p>
              ) : applications.length === 0 ? (
                <p className="py-10 text-center text-white/20">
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
            <p className="text-sm text-white/30">
              {infoSignups.length} signups
            </p>
            {infoSignups.length === 0 ? (
              <p className="py-10 text-center text-white/20">
                No info session signups yet.
              </p>
            ) : (
              infoSignups.map((s) => (
                <div key={s.id} className="border border-white/5 p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-base font-semibold text-white">
                        {s.name}
                      </h3>
                      <p className="text-sm text-white/30">{s.email}</p>
                    </div>
                    <span className="text-xs text-white/20">
                      {s.submittedAt
                        ? new Date(s.submittedAt).toLocaleDateString()
                        : "—"}
                    </span>
                  </div>
                  {s.interest && (
                    <div className="mt-3">
                      <p className="text-xs uppercase tracking-[0.15em] text-white/20">
                        interest
                      </p>
                      <p className="mt-1 text-sm text-white/60">{s.interest}</p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === "mentors" && (
          <div className="mt-8 space-y-4">
            <p className="text-sm text-white/30">{mentors.length} mentors</p>
            {mentors.length === 0 ? (
              <p className="py-10 text-center text-white/20">
                No mentor signups yet.
              </p>
            ) : (
              mentors.map((m) => (
                <div key={m.id} className="border border-white/5 p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-base font-semibold text-white">
                        {m.name}
                      </h3>
                      <p className="text-sm text-white/30">{m.email}</p>
                    </div>
                    <span className="text-xs text-white/20">
                      {m.submittedAt
                        ? new Date(m.submittedAt).toLocaleDateString()
                        : "—"}
                    </span>
                  </div>
                  {m.expertise && (
                    <div className="mt-3">
                      <p className="text-xs uppercase tracking-[0.15em] text-white/20">
                        expertise
                      </p>
                      <p className="mt-1 text-sm text-white/60">
                        {m.expertise}
                      </p>
                    </div>
                  )}
                  {m.contributionTypes && m.contributionTypes.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {m.contributionTypes.map((ct) => (
                        <span
                          key={ct}
                          className="rounded-full bg-white/5 px-3 py-1 text-xs text-white/40"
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
          <div className="mt-8 py-10 text-center text-white/20">
            Builder management coming after cohort starts.
          </div>
        )}

        {tab === "pods" && (
          <div className="mt-8 py-10 text-center text-white/20">
            Pod assignment available after applications close (March 15).
          </div>
        )}
      </div>
    </div>
  );
}
