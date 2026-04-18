"use client";

import {
  IconBrandGithub,
  IconExternalLink,
  IconSchool,
  IconSparkles,
} from "@tabler/icons-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

interface CandidateRow {
  uid: string;
  handle: string;
  name: string;
  avatarUrl?: string;
  oneLiner?: string;
  school?: string;
  major?: string;
  gradYear?: number;
  targetRoles: string[];
  aiTools: string[];
  availability?: string;
  tags: string[];
  mode?: string;
  cohort?: string;
  githubUsername?: string;
}

export function EmployerSearchScreen() {
  const [q, setQ] = useState("");
  const [school, setSchool] = useState("");
  const [role, setRole] = useState("");
  const [availability, setAvailability] = useState("");
  const [cohortOnly, setCohortOnly] = useState(false);
  const [candidates, setCandidates] = useState<CandidateRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [shortlist, setShortlist] = useState<Record<string, boolean>>({});

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (q) {
      params.set("q", q);
    }
    if (school) {
      params.set("school", school);
    }
    if (role) {
      params.set("role", role);
    }
    if (availability) {
      params.set("availability", availability);
    }
    if (cohortOnly) {
      params.set("cohort", "1");
    }
    return params.toString();
  }, [q, school, role, availability, cohortOnly]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const idToken = await getAuth().currentUser?.getIdToken();
        if (!idToken) {
          return;
        }
        const res = await fetch(`/api/employer/candidates?${queryString}`, {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok) {
          setCandidates([]);
          return;
        }
        const data = (await res.json()) as { candidates: CandidateRow[] };
        if (!cancelled) {
          setCandidates(data.candidates);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [queryString]);

  const shortlisted = candidates.filter((c) => shortlist[c.uid]);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto max-w-6xl px-6 py-10 md:px-8">
        <header className="mb-8">
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
            Employer · Candidate Search
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">
            Find standout students
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Every profile is proof-backed — projects, shipped work,
            endorsements.
          </p>
        </header>

        <div className="rounded-xl border border-border bg-surface p-4 md:p-5">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name, bio, tags…"
              className="h-10 rounded-md border border-border bg-input px-3 text-sm md:col-span-2"
            />
            <input
              type="text"
              value={school}
              onChange={(e) => setSchool(e.target.value)}
              placeholder="School (exact)"
              className="h-10 rounded-md border border-border bg-input px-3 text-sm"
            />
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Target role"
              className="h-10 rounded-md border border-border bg-input px-3 text-sm"
            />
            <select
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              className="h-10 rounded-md border border-border bg-input px-3 text-sm"
            >
              <option value="">Any availability</option>
              <option value="internship">Internship</option>
              <option value="full-time">Full-time</option>
              <option value="freelance">Freelance</option>
            </select>
          </div>
          <label className="mt-3 inline-flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={cohortOnly}
              onChange={(e) => setCohortOnly(e.target.checked)}
            />
            Cohort 1 accelerator only
          </label>
        </div>

        {shortlisted.length > 0 && (
          <div className="mt-5 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
            <strong className="text-foreground">
              {shortlisted.length} shortlisted
            </strong>
            <span className="text-muted-foreground">
              {" "}
              — {shortlisted.map((c) => c.name).join(", ")}
            </span>
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {loading && (
            <div className="col-span-full text-center text-sm text-muted-foreground py-10">
              Loading candidates…
            </div>
          )}
          {!loading && candidates.length === 0 && (
            <div className="col-span-full text-center text-sm text-muted-foreground py-10">
              No candidates match those filters.
            </div>
          )}
          {candidates.map((c) => (
            <CandidateCard
              key={c.uid}
              c={c}
              shortlisted={!!shortlist[c.uid]}
              onToggle={() =>
                setShortlist((prev) => ({
                  ...prev,
                  [c.uid]: !prev[c.uid],
                }))
              }
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function CandidateCard({
  c,
  shortlisted,
  onToggle,
}: {
  c: CandidateRow;
  shortlisted: boolean;
  onToggle: () => void;
}) {
  return (
    <article className="rounded-xl border border-border bg-surface p-4 flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 shrink-0 rounded-full bg-zinc-800 overflow-hidden">
          {c.avatarUrl && (
            <img
              src={c.avatarUrl}
              alt={c.name}
              className="h-full w-full object-cover"
            />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <Link
            href={`/b/${c.handle}`}
            target="_blank"
            className="text-sm font-semibold text-foreground hover:text-primary transition-colors no-underline inline-flex items-center gap-1"
          >
            {c.name} <IconExternalLink size={11} />
          </Link>
          {c.oneLiner && (
            <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">
              {c.oneLiner}
            </p>
          )}
        </div>
        {c.mode === "cohort" && (
          <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-[9px] font-medium uppercase tracking-wider text-primary">
            <IconSparkles size={10} /> Cohort 1
          </span>
        )}
      </div>

      {(c.school || c.major || c.gradYear) && (
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <IconSchool size={12} />
          <span className="truncate">
            {[c.school, c.major, c.gradYear].filter(Boolean).join(" · ")}
          </span>
        </div>
      )}

      {c.targetRoles.length > 0 && (
        <div>
          <p className="text-[9px] font-mono uppercase tracking-wider text-muted-foreground mb-1">
            Targeting
          </p>
          <div className="flex flex-wrap gap-1.5">
            {c.targetRoles.map((r) => (
              <span
                key={r}
                className="rounded-full border border-border bg-card px-2 py-0.5 text-[10px]"
              >
                {r}
              </span>
            ))}
          </div>
        </div>
      )}

      {c.aiTools.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {c.aiTools.slice(0, 6).map((t) => (
            <span
              key={t}
              className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-muted-foreground"
            >
              {t}
            </span>
          ))}
        </div>
      )}

      <div className="mt-auto flex items-center gap-2 pt-2 border-t border-border">
        {c.availability && (
          <span className="text-[10px] text-emerald-400 uppercase tracking-wider">
            {c.availability}
          </span>
        )}
        {c.githubUsername && (
          <a
            href={`https://github.com/${c.githubUsername}`}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto text-muted-foreground hover:text-foreground"
          >
            <IconBrandGithub size={14} />
          </a>
        )}
        <button
          type="button"
          onClick={onToggle}
          className={`rounded-md border px-2 py-1 text-[10px] transition-colors ${
            shortlisted
              ? "border-primary bg-primary/15 text-primary"
              : "border-border text-muted-foreground hover:text-foreground"
          }`}
        >
          {shortlisted ? "Shortlisted" : "Shortlist"}
        </button>
      </div>
    </article>
  );
}
