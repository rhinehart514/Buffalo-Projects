"use client";

import { IconExternalLink } from "@tabler/icons-react";
import Link from "next/link";
import { useEffect, useState } from "react";

interface Metrics {
  total: number;
  withProjects: number;
  withAvailability: number;
  withTargetRoles: number;
  aiReadiness: number;
  cohortMembers: number;
  profileCompletion: number;
}

interface RosterEntry {
  uid: string;
  handle: string;
  name: string;
  major?: string;
  gradYear?: number;
  targetRoles: string[];
  availability?: string;
  mode?: string;
  lastActiveAt?: string | Date;
  profileComplete: boolean;
}

interface Payload {
  school: string;
  metrics: Metrics;
  roster: RosterEntry[];
}

export function UniversityScreen() {
  const [school, setSchool] = useState("");
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async (schoolOverride?: string) => {
    setLoading(true);
    setError(null);
    try {
      const { getAuth } = await import("firebase/auth");
      const idToken = await getAuth().currentUser?.getIdToken();
      if (!idToken) {
        return;
      }
      const params = new URLSearchParams();
      if (schoolOverride) {
        params.set("school", schoolOverride);
      }
      const res = await fetch(`/api/university/roster?${params}`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setError(err.error ?? "Failed to load roster");
        return;
      }
      const payload = (await res.json()) as Payload;
      setData(payload);
      setSchool(payload.school);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto max-w-6xl px-6 py-10 md:px-8">
        <header className="mb-8 flex items-end justify-between gap-4 flex-wrap">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              University · Campus Dashboard
            </p>
            <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">
              {data?.school || "Campus dashboard"}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Your students, what they&apos;re building, and how employable they
              look.
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void load(school);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={school}
              onChange={(e) => setSchool(e.target.value)}
              placeholder="School (exact)"
              className="h-10 rounded-md border border-border bg-input px-3 text-sm"
            />
            <button
              type="submit"
              className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover transition-colors"
            >
              Load
            </button>
          </form>
        </header>

        {error && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        {loading && (
          <div className="text-sm text-muted-foreground">Loading…</div>
        )}

        {data && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
              <Metric label="Students" value={data.metrics.total} />
              <Metric
                label="Profile complete"
                value={`${data.metrics.profileCompletion}%`}
              />
              <Metric
                label="AI readiness"
                value={`${data.metrics.aiReadiness}%`}
              />
              <Metric
                label="Cohort 1 members"
                value={data.metrics.cohortMembers}
              />
            </div>

            <div className="rounded-xl border border-border bg-surface overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-card text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="text-left px-4 py-3">Student</th>
                    <th className="text-left px-4 py-3">Major</th>
                    <th className="text-left px-4 py-3">Grad</th>
                    <th className="text-left px-4 py-3">Targets</th>
                    <th className="text-left px-4 py-3">Available</th>
                    <th className="text-left px-4 py-3">Complete</th>
                    <th className="text-left px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {data.roster.map((r) => (
                    <tr key={r.uid} className="border-t border-border">
                      <td className="px-4 py-3 font-medium text-foreground">
                        {r.name}
                        {r.mode === "cohort" && (
                          <span className="ml-2 rounded-full border border-primary/40 bg-primary/10 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-primary">
                            Cohort 1
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {r.major ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {r.gradYear ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {r.targetRoles.slice(0, 2).join(", ") || "—"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {r.availability ?? "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            r.profileComplete
                              ? "text-emerald-400"
                              : "text-muted-foreground"
                          }
                        >
                          {r.profileComplete ? "Yes" : "No"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/b/${r.handle}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 text-primary hover:text-primary/80 no-underline"
                        >
                          View
                          <IconExternalLink size={11} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                  {data.roster.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-10 text-center text-muted-foreground"
                      >
                        No students registered from this school yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <div className="text-2xl font-semibold tabular-nums text-foreground">
        {value}
      </div>
      <div className="mt-1 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
    </div>
  );
}
