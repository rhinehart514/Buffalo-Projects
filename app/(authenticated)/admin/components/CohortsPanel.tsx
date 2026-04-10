"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import type { CohortItem, SessionItem } from "../types";

import { getIdToken } from "@/lib/getIdToken";

const SESSION_TYPES = [
  "workshop",
  "office-hours",
  "demo-day",
  "peer-review",
  "kickoff",
] as const;

const STATUS_COLORS: Record<string, string> = {
  upcoming: "text-blue-400",
  active: "text-green-400",
  completed: "text-muted-foreground",
};

const STATUS_FLOW: Record<string, string> = {
  upcoming: "active",
  active: "completed",
};

export function CohortsPanel() {
  const [cohorts, setCohorts] = useState<CohortItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    slug: "",
    startDate: "",
    endDate: "",
    weeks: "5",
    description: "",
  });

  // Session management
  const [expandedCohortId, setExpandedCohortId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [showSessionForm, setShowSessionForm] = useState(false);
  const [sessionForm, setSessionForm] = useState({
    week: "1",
    type: "workshop" as string,
    title: "",
    description: "",
    zoomLink: "",
    scheduledAt: "",
  });

  const fetchCohorts = async () => {
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }

      const res = await fetch("/api/admin/cohorts", {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { cohorts: CohortItem[] };
        setCohorts(data.cohorts ?? []);
      }
    } catch (err) {
      console.error("Failed to load cohorts:", err);
      toast.error("Failed to load cohorts");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchCohorts();
  }, []);

  const fetchSessions = async (cohortId: string) => {
    setSessionsLoading(true);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }

      const res = await fetch(`/api/admin/cohorts/${cohortId}/sessions`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { sessions: SessionItem[] };
        setSessions(data.sessions ?? []);
      }
    } catch (err) {
      console.error("Failed to load sessions:", err);
      toast.error("Failed to load sessions");
    } finally {
      setSessionsLoading(false);
    }
  };

  const handleCreate = async () => {
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }

      const res = await fetch("/api/admin/cohorts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: form.name,
          slug: form.slug.toLowerCase().replace(/[^a-z0-9-]/g, ""),
          startDate: form.startDate,
          endDate: form.endDate,
          weeks: Number(form.weeks) || 5,
          description: form.description || undefined,
        }),
      });

      if (res.ok) {
        toast.success("Cohort created");
        setForm({
          name: "",
          slug: "",
          startDate: "",
          endDate: "",
          weeks: "5",
          description: "",
        });
        setShowForm(false);
        await fetchCohorts();
      } else {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(data.error ?? "Failed to create cohort");
      }
    } catch (err) {
      console.error("Failed to create cohort:", err);
      toast.error("Failed to create cohort");
    }
  };

  const handleStatusChange = async (cohort: CohortItem) => {
    const nextStatus = STATUS_FLOW[cohort.status];
    if (!nextStatus) {
      return;
    }

    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }

      const res = await fetch(`/api/admin/cohorts/${cohort.id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: nextStatus }),
      });

      if (res.ok) {
        toast.success(`Cohort moved to ${nextStatus}`);
        await fetchCohorts();
      }
    } catch (err) {
      console.error("Failed to update cohort status:", err);
      toast.error("Failed to update status");
    }
  };

  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    if (pendingDelete !== id) {
      setPendingDelete(id);
      toast("Delete this cohort and all sessions? Click again to confirm.");
      return;
    }
    setPendingDelete(null);
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }

      await fetch(`/api/admin/cohorts/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (expandedCohortId === id) {
        setExpandedCohortId(null);
        setSessions([]);
      }
      await fetchCohorts();
    } catch (err) {
      console.error("Failed to delete cohort:", err);
      toast.error("Failed to delete cohort");
    }
  };

  const handleCreateSession = async () => {
    if (!expandedCohortId) {
      return;
    }
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        return;
      }

      const res = await fetch(
        `/api/admin/cohorts/${expandedCohortId}/sessions`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            week: Number(sessionForm.week),
            type: sessionForm.type,
            title: sessionForm.title,
            description: sessionForm.description || undefined,
            zoomLink: sessionForm.zoomLink,
            scheduledAt: sessionForm.scheduledAt,
          }),
        },
      );

      if (res.ok) {
        toast.success("Session created");
        setSessionForm({
          week: "1",
          type: "workshop",
          title: "",
          description: "",
          zoomLink: "",
          scheduledAt: "",
        });
        setShowSessionForm(false);
        await fetchSessions(expandedCohortId);
      } else {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(data.error ?? "Failed to create session");
      }
    } catch (err) {
      console.error("Failed to create session:", err);
      toast.error("Failed to create session");
    }
  };

  const toggleExpand = (cohortId: string) => {
    if (expandedCohortId === cohortId) {
      setExpandedCohortId(null);
      setSessions([]);
      setShowSessionForm(false);
    } else {
      setExpandedCohortId(cohortId);
      setShowSessionForm(false);
      void fetchSessions(cohortId);
    }
  };

  const formatDate = (d: string) => {
    try {
      return new Date(d).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return d;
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
          {cohorts.length} cohort{cohorts.length !== 1 ? "s" : ""}
        </p>
        <button
          onClick={() => setShowForm(!showForm)}
          className="rounded-full bg-primary px-4 py-2 text-xs font-medium text-foreground hover:brightness-110 transition-all"
        >
          {showForm ? "Cancel" : "+ Create cohort"}
        </button>
      </div>

      {showForm && (
        <div className="border border-border p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <input
              placeholder="Cohort name (e.g. Spring 2026)"
              value={form.name}
              onChange={(e) => {
                const name = e.target.value;
                setForm((f) => ({
                  ...f,
                  name,
                  slug: name
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-|-$/g, ""),
                }));
              }}
              className="border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
            <input
              placeholder="Slug (url-safe)"
              value={form.slug}
              onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
              className="border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
            <div className="space-y-1">
              <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Start date
              </label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) =>
                  setForm((f) => ({ ...f, startDate: e.target.value }))
                }
                className="w-full border border-border bg-transparent px-3 py-2 text-sm text-foreground"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                End date
              </label>
              <input
                type="date"
                value={form.endDate}
                onChange={(e) =>
                  setForm((f) => ({ ...f, endDate: e.target.value }))
                }
                className="w-full border border-border bg-transparent px-3 py-2 text-sm text-foreground"
              />
            </div>
            <input
              placeholder="Weeks (default 5)"
              type="number"
              min={1}
              max={12}
              value={form.weeks}
              onChange={(e) =>
                setForm((f) => ({ ...f, weeks: e.target.value }))
              }
              className="border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
            <div />
            <textarea
              placeholder="Description (optional)"
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              rows={2}
              className="col-span-2 border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
            />
          </div>
          <button
            onClick={() => void handleCreate()}
            disabled={
              !form.name || !form.slug || !form.startDate || !form.endDate
            }
            className="rounded-full bg-primary px-6 py-2 text-sm font-medium text-foreground hover:brightness-110 transition-all disabled:opacity-30"
          >
            Create cohort
          </button>
        </div>
      )}

      <div className="space-y-4">
        {cohorts.map((cohort) => (
          <div key={cohort.id} className="border border-border space-y-0">
            {/* Cohort header */}
            <div className="p-5">
              <div className="flex items-start justify-between">
                <button
                  onClick={() => toggleExpand(cohort.id)}
                  className="text-left flex-1"
                >
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-foreground">
                      {cohort.name}
                    </h3>
                    <span
                      className={`text-[10px] font-medium uppercase ${STATUS_COLORS[cohort.status] ?? "text-muted-foreground"}`}
                    >
                      {cohort.status}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {formatDate(cohort.startDate)} &ndash;{" "}
                    {formatDate(cohort.endDate)} &middot; {cohort.weeks} weeks
                  </p>
                  {cohort.description && (
                    <p className="text-xs text-muted-foreground mt-1 truncate max-w-md">
                      {cohort.description}
                    </p>
                  )}
                </button>
                <div className="flex items-center gap-3 ml-4">
                  {STATUS_FLOW[cohort.status] && (
                    <button
                      onClick={() => void handleStatusChange(cohort)}
                      className="text-xs text-primary hover:text-primary/80 transition-colors"
                    >
                      Move to {STATUS_FLOW[cohort.status]}
                    </button>
                  )}
                  <button
                    onClick={() => void handleDelete(cohort.id)}
                    className={`text-xs transition-colors ${pendingDelete === cohort.id ? "text-red-400 font-medium" : "text-red-400/50 hover:text-red-400"}`}
                  >
                    {pendingDelete === cohort.id ? "Confirm delete" : "Delete"}
                  </button>
                </div>
              </div>
            </div>

            {/* Expanded: sessions */}
            {expandedCohortId === cohort.id && (
              <div className="border-t border-border p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">
                    Sessions
                  </p>
                  <button
                    onClick={() => setShowSessionForm(!showSessionForm)}
                    className="text-xs text-primary hover:text-primary/80 transition-colors"
                  >
                    {showSessionForm ? "Cancel" : "+ Add session"}
                  </button>
                </div>

                {showSessionForm && (
                  <div className="border border-border p-4 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        placeholder="Title"
                        value={sessionForm.title}
                        onChange={(e) =>
                          setSessionForm((f) => ({
                            ...f,
                            title: e.target.value,
                          }))
                        }
                        className="col-span-2 border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
                      />
                      <div className="space-y-1">
                        <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          Week
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={cohort.weeks}
                          value={sessionForm.week}
                          onChange={(e) =>
                            setSessionForm((f) => ({
                              ...f,
                              week: e.target.value,
                            }))
                          }
                          className="w-full border border-border bg-transparent px-3 py-2 text-sm text-foreground"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          Type
                        </label>
                        <select
                          value={sessionForm.type}
                          onChange={(e) =>
                            setSessionForm((f) => ({
                              ...f,
                              type: e.target.value,
                            }))
                          }
                          className="w-full border border-border bg-transparent px-3 py-2 text-sm text-foreground"
                        >
                          {SESSION_TYPES.map((t) => (
                            <option key={t} value={t} className="bg-background">
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                      <input
                        placeholder="Zoom link"
                        value={sessionForm.zoomLink}
                        onChange={(e) =>
                          setSessionForm((f) => ({
                            ...f,
                            zoomLink: e.target.value,
                          }))
                        }
                        className="col-span-2 border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
                      />
                      <div className="col-span-2 space-y-1">
                        <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          Scheduled at
                        </label>
                        <input
                          type="datetime-local"
                          value={sessionForm.scheduledAt}
                          onChange={(e) =>
                            setSessionForm((f) => ({
                              ...f,
                              scheduledAt: e.target.value,
                            }))
                          }
                          className="w-full border border-border bg-transparent px-3 py-2 text-sm text-foreground"
                        />
                      </div>
                      <textarea
                        placeholder="Description (optional)"
                        value={sessionForm.description}
                        onChange={(e) =>
                          setSessionForm((f) => ({
                            ...f,
                            description: e.target.value,
                          }))
                        }
                        rows={2}
                        className="col-span-2 border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
                      />
                    </div>
                    <button
                      onClick={() => void handleCreateSession()}
                      disabled={
                        !sessionForm.title ||
                        !sessionForm.zoomLink ||
                        !sessionForm.scheduledAt
                      }
                      className="rounded-full bg-primary px-6 py-2 text-sm font-medium text-foreground hover:brightness-110 transition-all disabled:opacity-30"
                    >
                      Create session
                    </button>
                  </div>
                )}

                {sessionsLoading ? (
                  <p className="text-sm text-muted-foreground">Loading...</p>
                ) : sessions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No sessions yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {sessions.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-start justify-between border border-border p-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-foreground">
                              {s.title}
                            </span>
                            <span className="text-[10px] text-muted-foreground uppercase">
                              {s.type}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              W{s.week}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {formatDate(s.scheduledAt)}
                          </p>
                          {s.recordingUrl && (
                            <a
                              href={s.recordingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] text-primary hover:text-primary/80 transition-colors mt-1 inline-block"
                            >
                              Recording
                            </a>
                          )}
                        </div>
                        <a
                          href={s.zoomLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-primary hover:text-primary/80 transition-colors ml-4"
                        >
                          Zoom
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
