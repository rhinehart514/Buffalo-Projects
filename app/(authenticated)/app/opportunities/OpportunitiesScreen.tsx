"use client";

import { Bookmark } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import {
  Button,
  EmptyState,
  PageHeader,
  PageShell,
  Skeleton,
  Surface,
} from "@/components/ui-next";
import { useAuthStore } from "@/stores/authStore";
import type { Opportunity } from "@/types/accelerator";

// ─── Helpers ─────────────────────────────────────────────────────────

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

type FilterKey = "all" | "grants" | "programs" | "partnerships" | "saved";

function categorize(opp: Opportunity): "grants" | "programs" | "partnerships" {
  const t = (opp.type || "").toLowerCase();
  if (t === "grant") {
    return "grants";
  }
  if (t === "collaboration" || t === "job") {
    return "partnerships";
  }
  return "programs";
}

const TYPE_LABEL: Record<"grants" | "programs" | "partnerships", string> = {
  grants: "Grant",
  programs: "Program",
  partnerships: "Partnership",
};

// ─── Match score (skill/tag matching) ────────────────────────────────

function matchScore(opp: Opportunity, skills: string[]): number {
  if (!skills.length) {
    return 0;
  }

  const normalize = (s: string) => s.toLowerCase().trim();
  const userSkills = new Set(skills.map(normalize));

  // Score based on multiple signals
  let score = 0;
  let signals = 0;

  // 1. Direct tag matches (strongest signal - 40 points max)
  const oppTags = (opp.tags ?? []).map(normalize);
  const tagMatches = oppTags.filter((t) => userSkills.has(t)).length;
  if (oppTags.length > 0) {
    const tagRatio = tagMatches / oppTags.length;
    score += Math.min(40, tagRatio * 50);
    signals++;
  }

  // 2. Title keyword matches (20 points max)
  const titleWords = opp.title.toLowerCase().split(/\s+/);
  const titleHits = titleWords.filter((w) =>
    skills.some((s) => w.includes(normalize(s)) || normalize(s).includes(w)),
  ).length;
  if (titleWords.length > 0) {
    score += Math.min(20, (titleHits / Math.min(titleWords.length, 5)) * 25);
    signals++;
  }

  // 3. Description keyword matches (25 points max)
  const descWords = new Set(opp.description.toLowerCase().split(/\s+/));
  const descHits = skills.filter((s) =>
    Array.from(descWords).some(
      (w) => w.includes(normalize(s)) || normalize(s).includes(w),
    ),
  ).length;
  score += Math.min(25, (descHits / skills.length) * 30);
  signals++;

  // 4. Recency bonus if deadline is upcoming (15 points max)
  if (opp.deadline) {
    const daysUntil = Math.floor(
      (new Date(opp.deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24),
    );
    if (daysUntil >= 0 && daysUntil <= 30) {
      score += Math.max(0, 15 - daysUntil * 0.4);
    }
  }

  // Normalize: if no signals matched, return 0
  if (signals === 0 || score < 10) {
    return 0;
  }

  // Round and cap at 99
  return Math.min(99, Math.round(score));
}

// ─── Card ────────────────────────────────────────────────────────────

function OpportunityCard({
  opp,
  saved,
  onToggleSave,
}: {
  opp: Opportunity;
  saved: boolean;
  onToggleSave: () => void;
}) {
  const cat = categorize(opp);
  return (
    <Surface
      as="article"
      variant="glass"
      radius="lg"
      padding="lg"
      interactive
      className="group relative flex flex-col"
    >
      <Link
        href={`/opportunities/${opp.id}`}
        className="absolute inset-0 z-10 rounded-[16px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary/70"
        aria-label={`Open ${opp.title}`}
      />
      <div className="relative flex items-start justify-between gap-3">
        <span className="inline-flex items-center rounded-full bg-glass-fill-elevated px-2.5 py-0.5 text-[11px] font-medium text-foreground-secondary">
          {TYPE_LABEL[cat]}
        </span>
        <button
          type="button"
          aria-label={saved ? "Remove bookmark" : "Save opportunity"}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onToggleSave();
          }}
          className={`relative z-20 inline-flex h-8 w-8 items-center justify-center rounded-[10px] transition-colors ${
            saved
              ? "text-primary"
              : "text-foreground-secondary hover:text-foreground"
          }`}
        >
          <Bookmark
            size={18}
            strokeWidth={1.5}
            fill={saved ? "currentColor" : "none"}
          />
        </button>
      </div>
      <h3 className="mt-3 text-[16px] font-semibold leading-tight text-foreground font-[family-name:var(--font-geist)]">
        {opp.title}
      </h3>
      <p className="mt-1 text-[13px] text-foreground-secondary line-clamp-3">
        {opp.description}
      </p>
      {opp.deadline && (
        <p className="mt-3 text-[12px] text-foreground-secondary">
          Deadline {new Date(opp.deadline).toLocaleDateString()}
        </p>
      )}
    </Surface>
  );
}

// ─── Screen ──────────────────────────────────────────────────────────

const FILTERS: Array<{ key: FilterKey; label: string }> = [
  { key: "all", label: "All" },
  { key: "grants", label: "Grants" },
  { key: "programs", label: "Programs" },
  { key: "partnerships", label: "Partnerships" },
  { key: "saved", label: "Saved" },
];

export function OpportunitiesScreen() {
  const { user, loading: authLoading } = useAuthStore();
  const [opps, setOpps] = useState<Opportunity[]>([]);
  const [skills, setSkills] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [saved, setSaved] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (authLoading || !user) {
      setLoading(false);
      return;
    }
    void (async () => {
      try {
        const token = await getIdToken();
        if (!token) {
          return;
        }
        const [oppsRes, builderRes] = await Promise.all([
          fetch("/api/opportunities", {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch("/api/builder", {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);
        if (oppsRes.ok) {
          const data = (await oppsRes.json()) as {
            opportunities: Opportunity[];
          };
          setOpps(data.opportunities ?? []);
        }
        if (builderRes.ok) {
          const data = (await builderRes.json()) as {
            builder: { tags?: string[] } | null;
          };
          setSkills(data.builder?.tags ?? []);
        }
        // Hydrate saved IDs.
        const savedRes = await fetch("/api/opportunities/saved", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (savedRes.ok) {
          const data = (await savedRes.json()) as {
            savedOpportunities?: string[];
          };
          if (Array.isArray(data.savedOpportunities)) {
            setSaved(new Set(data.savedOpportunities));
          }
        }
      } catch {
        toast.error("Failed to load opportunities.");
      } finally {
        setLoading(false);
      }
    })();
  }, [user, authLoading]);

  const top = useMemo(() => {
    if (!skills.length || !opps.length) {
      return [];
    }
    return [...opps]
      .map((o) => ({ opp: o, score: matchScore(o, skills) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  }, [opps, skills]);

  const filtered = useMemo(() => {
    return opps.filter((opp) => {
      if (filter === "saved") {
        return saved.has(opp.id);
      }
      if (filter === "all") {
        return true;
      }
      return categorize(opp) === filter;
    });
  }, [opps, filter, saved]);

  const toggleSave = (id: string) => {
    let willSave = false;
    setSaved((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        willSave = false;
      } else {
        next.add(id);
        willSave = true;
        toast.success("Saved. View in Saved tab.");
      }
      return next;
    });
    void (async () => {
      try {
        const token = await getIdToken();
        if (!token) {
          return;
        }
        const res = await fetch(`/api/opportunities/${id}/save`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ saved: willSave }),
        });
        if (!res.ok) {
          throw new Error(`save failed (${res.status})`);
        }
      } catch {
        // Revert on failure.
        setSaved((prev) => {
          const next = new Set(prev);
          if (willSave) {
            next.delete(id);
          } else {
            next.add(id);
          }
          return next;
        });
        toast.error("Couldn't save. Try again.");
      }
    })();
  };

  return (
    <PageShell>
      <div className="mx-auto max-w-[1100px] space-y-6">
        <PageHeader
          eyebrow="Opportunities"
          title="Turn visibility into opportunity."
          description="Browse grants, programs, and partnerships through the lens of what your page already makes visible."
        />

        {/* Matched for you */}
        {skills.length === 0 ? (
          <Surface className="flex items-center justify-between gap-4">
            <p className="text-[14px] text-foreground">
              Add skills to your identity so matching has a stronger signal.
            </p>
            <Button asChild>
              <Link href="/app/settings#profile">Add skills</Link>
            </Button>
          </Surface>
        ) : top.length > 0 ? (
          <Surface as="section" variant="raised" radius="xl" padding="xl">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-secondary">
                Strongest matches
              </p>
              <button
                type="button"
                className="text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
                onClick={() => setFilter("all")}
              >
                View all matches
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {top.map(({ opp, score }) => (
                <Link
                  key={opp.id}
                  href={`/opportunities/${opp.id}`}
                  className="rounded-[14px] border border-glass-border bg-glass-fill p-4 transition-colors hover:bg-glass-fill-elevated focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary/70"
                  aria-label={`Open ${opp.title}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-full bg-glass-fill-elevated px-2 py-0.5 text-[11px] font-medium text-foreground-secondary">
                      {TYPE_LABEL[categorize(opp)]}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                      {score}% match
                    </span>
                  </div>
                  <p className="mt-2 text-[14px] font-semibold text-foreground line-clamp-2">
                    {opp.title}
                  </p>
                  <p className="mt-1 text-[13px] text-foreground-secondary">
                    {opp.description.slice(0, 60)}
                    {opp.description.length > 60 ? "…" : ""}
                  </p>
                </Link>
              ))}
            </div>
          </Surface>
        ) : null}

        {/* Filters */}
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => {
            const isActive = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`inline-flex h-9 items-center rounded-full px-4 text-[13px] font-medium transition-colors ${
                  isActive
                    ? "bg-glass-fill-elevated border border-primary/30 text-foreground"
                    : "border border-glass-border bg-glass-fill text-foreground-secondary hover:text-foreground"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} variant="card" className="h-44" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          filter === "saved" ? (
            <EmptyState
              icon={<Bookmark size={20} strokeWidth={1.5} />}
              title="Bookmark opportunities to find them fast."
            />
          ) : opps.length === 0 ? (
            <EmptyState
              icon={<Bookmark size={20} strokeWidth={1.5} />}
              title="No opportunities yet"
              description="Check back soon for grants, programs, and partnerships."
            />
          ) : (
            <Surface className="text-center">
              <p className="text-[14px] text-foreground-secondary">
                No matches for that filter. Try removing one.
              </p>
              <button
                type="button"
                onClick={() => setFilter("all")}
                className="mt-3 text-[13px] font-medium text-primary"
              >
                Reset filter
              </button>
            </Surface>
          )
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filtered.map((opp) => (
              <OpportunityCard
                key={opp.id}
                opp={opp}
                saved={saved.has(opp.id)}
                onToggleSave={() => toggleSave(opp.id)}
              />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}
