"use client";

import {
  Bookmark,
  ChevronDown,
  Eye,
  ExternalLink,
  Filter,
  Loader2,
  Search,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui-next";
import { useAuthStore } from "@/stores/authStore";

interface BuilderCandidate {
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
  mode: string;
  cohort?: string;
  githubUsername?: string;
  projectCount: number;
  updateCount: number;
  vouchCount: number;
  readinessLabel: string;
  featuredReason: string;
}

interface OperatorInteraction {
  builderId: string;
  type: "viewed" | "interested" | "saved";
  createdAt: string;
}

type FilterTab = "all" | "viewed" | "interested" | "saved";

const SKILLS_OPTIONS = [
  "React",
  "Next.js",
  "TypeScript",
  "Python",
  "Node.js",
  "AI/ML",
  "Mobile",
  "Design",
  "Backend",
  "Full-stack",
];

const AVAILABILITY_OPTIONS = [
  { value: "internship", label: "Internship" },
  { value: "full-time", label: "Full-time" },
  { value: "freelance", label: "Freelance" },
];

export function OperatorDashboard() {
  useAuthStore(); // Auth state managed by layout
  const [candidates, setCandidates] = useState<BuilderCandidate[]>([]);
  const [interactions, setInteractions] = useState<OperatorInteraction[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [selectedAvailability, setSelectedAvailability] = useState<string>("");
  const [cohortOnly, setCohortOnly] = useState(false);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [showFilters, setShowFilters] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const getToken = useCallback(async () => {
    const { getAuth } = await import("firebase/auth");
    return getAuth().currentUser?.getIdToken();
  }, []);

  const fetchCandidates = useCallback(async () => {
    const token = await getToken();
    if (!token) {
      return;
    }

    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery) {
        params.set("q", searchQuery);
      }
      if (selectedAvailability) {
        params.set("availability", selectedAvailability);
      }
      if (cohortOnly) {
        params.set("cohort", "1");
      }
      if (selectedSkills.length > 0) {
        params.set("skills", selectedSkills.join(","));
      }

      const res = await fetch(`/api/operator/builders?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const data = (await res.json()) as { builders: BuilderCandidate[] };
        setCandidates(data.builders);
      }
    } finally {
      setLoading(false);
    }
  }, [searchQuery, selectedAvailability, cohortOnly, selectedSkills, getToken]);

  const fetchInteractions = useCallback(async () => {
    const token = await getToken();
    if (!token) {
      return;
    }

    try {
      const res = await fetch("/api/operator/interactions", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const data = (await res.json()) as {
          interactions: OperatorInteraction[];
        };
        setInteractions(data.interactions);
      }
    } catch {
      // Silently fail for interactions
    }
  }, [getToken]);

  useEffect(() => {
    void fetchCandidates();
  }, [fetchCandidates]);

  useEffect(() => {
    void fetchInteractions();
  }, [fetchInteractions]);

  const recordInteraction = async (
    builderId: string,
    type: "viewed" | "interested" | "saved",
  ) => {
    const token = await getToken();
    if (!token) {
      return;
    }

    setActionLoading(`${builderId}-${type}`);
    try {
      await fetch("/api/operator/interactions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ builderId, type }),
      });
      await fetchInteractions();
    } finally {
      setActionLoading(null);
    }
  };

  const removeInteraction = async (
    builderId: string,
    type: "viewed" | "interested" | "saved",
  ) => {
    const token = await getToken();
    if (!token) {
      return;
    }

    setActionLoading(`${builderId}-${type}`);
    try {
      await fetch("/api/operator/interactions", {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ builderId, type }),
      });
      await fetchInteractions();
    } finally {
      setActionLoading(null);
    }
  };

  const hasInteraction = (builderId: string, type: string) =>
    interactions.some((i) => i.builderId === builderId && i.type === type);

  const filteredCandidates = candidates.filter((c) => {
    if (activeTab === "viewed") {
      return hasInteraction(c.uid, "viewed");
    }
    if (activeTab === "interested") {
      return hasInteraction(c.uid, "interested");
    }
    if (activeTab === "saved") {
      return hasInteraction(c.uid, "saved");
    }
    return true;
  });

  const viewedCount = interactions.filter((i) => i.type === "viewed").length;
  const interestedCount = interactions.filter(
    (i) => i.type === "interested",
  ).length;
  const savedCount = interactions.filter((i) => i.type === "saved").length;

  return (
    <div className="min-h-dvh bg-background">
      {/* Ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none fixed left-1/2 top-0 h-[600px] w-[800px] -translate-x-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(ellipse, hsl(var(--glow-accent)) 0%, transparent 70%)",
        }}
      />

      <div className="relative mx-auto max-w-6xl px-6 py-8">
        {/* Header */}
        <header className="mb-8">
          <h1 className="text-[28px] font-bold text-foreground">
            Private Review Pipeline
          </h1>
          <p className="mt-1 text-sm text-foreground-secondary">
            Internal operator attention stays here until real partners exist.
            Review builders by what they shipped, updated, and the vouches they
            earned.
          </p>
        </header>

        {/* Stats row */}
        <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatCard label="Total Builders" value={candidates.length} />
          <StatCard label="Viewed" value={viewedCount} />
          <StatCard label="Interested" value={interestedCount} accent />
          <StatCard label="Saved" value={savedCount} />
        </div>

        {/* Filters */}
        <div className="mb-6 rounded-card border border-glass-border bg-glass-fill p-4 backdrop-blur-surface">
          {/* Search + filter toggle */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                size={18}
                strokeWidth={1.5}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground-secondary"
              />
              <input
                type="text"
                placeholder="Search by name, skills, school..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-10 w-full rounded-xl border border-glass-border bg-glass-fill-elevated pl-10 pr-4 text-sm text-foreground placeholder:text-foreground-secondary focus:border-primary/40 focus:outline-none"
              />
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="flex h-10 items-center gap-2 rounded-xl border border-glass-border bg-glass-fill-elevated px-4 text-sm text-foreground-secondary transition-colors hover:text-foreground"
            >
              <Filter size={16} strokeWidth={1.5} />
              Filters
              <ChevronDown
                size={14}
                strokeWidth={1.5}
                className={`transition-transform ${showFilters ? "rotate-180" : ""}`}
              />
            </button>
          </div>

          {/* Expanded filters */}
          {showFilters && (
            <div className="mt-4 flex flex-wrap gap-3 border-t border-glass-border pt-4">
              {/* Skills */}
              <div className="flex flex-wrap gap-2">
                {SKILLS_OPTIONS.map((skill) => (
                  <button
                    key={skill}
                    onClick={() =>
                      setSelectedSkills((prev) =>
                        prev.includes(skill)
                          ? prev.filter((s) => s !== skill)
                          : [...prev, skill],
                      )
                    }
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                      selectedSkills.includes(skill)
                        ? "bg-primary/20 text-primary border border-primary/30"
                        : "bg-glass-fill-elevated text-foreground-secondary border border-glass-border hover:text-foreground"
                    }`}
                  >
                    {skill}
                  </button>
                ))}
              </div>

              {/* Availability */}
              <select
                value={selectedAvailability}
                onChange={(e) => setSelectedAvailability(e.target.value)}
                className="h-8 rounded-lg border border-glass-border bg-glass-fill-elevated px-3 text-xs text-foreground focus:outline-none"
              >
                <option value="">Any availability</option>
                {AVAILABILITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {/* Cohort toggle */}
              <button
                onClick={() => setCohortOnly(!cohortOnly)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  cohortOnly
                    ? "bg-primary/20 text-primary border border-primary/30"
                    : "bg-glass-fill-elevated text-foreground-secondary border border-glass-border hover:text-foreground"
                }`}
              >
                Cohort only
              </button>

              {/* Clear */}
              {(selectedSkills.length > 0 ||
                selectedAvailability ||
                cohortOnly) && (
                <button
                  onClick={() => {
                    setSelectedSkills([]);
                    setSelectedAvailability("");
                    setCohortOnly(false);
                  }}
                  className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs text-destructive hover:underline"
                >
                  <X size={12} strokeWidth={1.5} />
                  Clear
                </button>
              )}
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="mb-4 flex gap-1 rounded-xl bg-glass-fill p-1">
          {(
            [
              { key: "all", label: "All" },
              { key: "viewed", label: "Viewed" },
              { key: "interested", label: "Interested" },
              { key: "saved", label: "Saved" },
            ] as const
          ).map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`flex-1 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === key
                  ? "bg-glass-fill-elevated text-foreground shadow-sm"
                  : "text-foreground-secondary hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Builder list */}
        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <Loader2
              size={24}
              strokeWidth={1.5}
              className="animate-spin text-foreground-secondary"
            />
          </div>
        ) : filteredCandidates.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center text-center">
            <p className="text-foreground-secondary">No builders found</p>
            <p className="mt-1 text-sm text-foreground-secondary">
              Try adjusting your filters
            </p>
          </div>
        ) : (
          <div className="grid gap-4">
            {filteredCandidates.map((builder) => (
              <BuilderCard
                key={builder.uid}
                builder={builder}
                isViewed={hasInteraction(builder.uid, "viewed")}
                isInterested={hasInteraction(builder.uid, "interested")}
                isSaved={hasInteraction(builder.uid, "saved")}
                actionLoading={actionLoading}
                onView={() => void recordInteraction(builder.uid, "viewed")}
                onInterested={() =>
                  void (hasInteraction(builder.uid, "interested")
                    ? removeInteraction(builder.uid, "interested")
                    : recordInteraction(builder.uid, "interested"))
                }
                onSave={() =>
                  void (hasInteraction(builder.uid, "saved")
                    ? removeInteraction(builder.uid, "saved")
                    : recordInteraction(builder.uid, "saved"))
                }
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-card border p-4 backdrop-blur-surface ${
        accent
          ? "border-primary/20 bg-primary/5"
          : "border-glass-border bg-glass-fill"
      }`}
    >
      <p className="text-xs font-medium uppercase tracking-wide text-foreground-secondary">
        {label}
      </p>
      <p
        className={`mt-1 text-2xl font-bold ${accent ? "text-primary" : "text-foreground"}`}
      >
        {value}
      </p>
    </div>
  );
}

function BuilderCard({
  builder,
  isViewed,
  isInterested,
  isSaved,
  actionLoading,
  onView,
  onInterested,
  onSave,
}: {
  builder: BuilderCandidate;
  isViewed: boolean;
  isInterested: boolean;
  isSaved: boolean;
  actionLoading: string | null;
  onView: () => void;
  onInterested: () => void;
  onSave: () => void;
}) {
  const profileUrl = `/b/${builder.handle}`;

  return (
    <div className="group rounded-card border border-glass-border bg-glass-fill p-5 backdrop-blur-surface transition-colors hover:border-glass-border-strong">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        {/* Left: Avatar + info */}
        <div className="flex gap-4">
          {/* Avatar */}
          <Link href={profileUrl} onClick={onView}>
            <div className="relative h-14 w-14 flex-shrink-0 overflow-hidden rounded-full bg-glass-fill-elevated">
              {builder.avatarUrl ? (
                <img
                  src={builder.avatarUrl}
                  alt={builder.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-lg font-semibold text-foreground-secondary">
                  {builder.name?.[0]?.toUpperCase() ?? "?"}
                </div>
              )}
              {isViewed && (
                <div className="absolute -bottom-0.5 -right-0.5 rounded-full border-2 border-background bg-foreground-secondary p-0.5">
                  <Eye size={8} strokeWidth={2} className="text-background" />
                </div>
              )}
            </div>
          </Link>

          {/* Info */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <Link
                href={profileUrl}
                onClick={onView}
                className="truncate text-base font-semibold text-foreground hover:text-primary transition-colors"
              >
                {builder.name}
              </Link>
              {builder.mode === "cohort" && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                  Cohort
                </span>
              )}
            </div>
            {builder.oneLiner && (
              <p className="mt-0.5 line-clamp-1 text-sm text-foreground-secondary">
                {builder.oneLiner}
              </p>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                {builder.readinessLabel}
              </span>
              <span className="text-xs text-foreground-secondary">
                {builder.featuredReason}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-foreground-secondary">
              {builder.school && <span>{builder.school}</span>}
              {builder.major && <span>{builder.major}</span>}
              {builder.gradYear && <span>Class of {builder.gradYear}</span>}
              {builder.availability && (
                <span className="capitalize">{builder.availability}</span>
              )}
            </div>
            {/* Tags */}
            {(builder.targetRoles.length > 0 || builder.tags.length > 0) && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {builder.targetRoles.slice(0, 3).map((role) => (
                  <span
                    key={role}
                    className="rounded-md bg-glass-fill-elevated px-2 py-0.5 text-[11px] text-foreground-secondary"
                  >
                    {role}
                  </span>
                ))}
                {builder.tags.slice(0, 2).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-glass-fill-elevated px-2 py-0.5 text-[11px] text-foreground-secondary"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-foreground-secondary">
              <span className="rounded-md bg-glass-fill-elevated px-2 py-1">
                {builder.projectCount} project
                {builder.projectCount === 1 ? "" : "s"}
              </span>
              <span className="rounded-md bg-glass-fill-elevated px-2 py-1">
                {builder.updateCount} update
                {builder.updateCount === 1 ? "" : "s"}
              </span>
              <span className="rounded-md bg-glass-fill-elevated px-2 py-1">
                {builder.vouchCount} vouch
                {builder.vouchCount === 1 ? "" : "es"}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 sm:flex-shrink-0">
          <Button
            variant={isInterested ? "primary" : "secondary"}
            size="sm"
            onClick={onInterested}
            disabled={actionLoading === `${builder.uid}-interested`}
            className="gap-1.5"
          >
            {actionLoading === `${builder.uid}-interested` ? (
              <Loader2 size={14} strokeWidth={1.5} className="animate-spin" />
            ) : (
              <>{isInterested ? "Interested" : "Mark Interested"}</>
            )}
          </Button>
          <button
            onClick={onSave}
            disabled={actionLoading === `${builder.uid}-saved`}
            className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
              isSaved
                ? "border-primary/30 bg-primary/10 text-primary"
                : "border-glass-border bg-glass-fill-elevated text-foreground-secondary hover:text-foreground"
            }`}
            title={isSaved ? "Remove from saved" : "Save for later"}
          >
            {actionLoading === `${builder.uid}-saved` ? (
              <Loader2 size={16} strokeWidth={1.5} className="animate-spin" />
            ) : (
              <Bookmark
                size={16}
                strokeWidth={1.5}
                fill={isSaved ? "currentColor" : "none"}
              />
            )}
          </button>
          <Link
            href={profileUrl}
            onClick={onView}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-glass-border bg-glass-fill-elevated text-foreground-secondary transition-colors hover:text-foreground"
            title="View profile"
          >
            <ExternalLink size={16} strokeWidth={1.5} />
          </Link>
        </div>
      </div>
    </div>
  );
}
