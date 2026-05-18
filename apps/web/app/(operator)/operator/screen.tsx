"use client";

import {
  ChevronDown,
  ExternalLink,
  Filter,
  Loader2,
  Search,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import {
  Button,
  EvidenceReviewDrawer,
  OperatorQueueTable,
  type OperatorQueueItem,
} from "@/components/ui-next";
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

function getQueueReadiness(
  builder: BuilderCandidate,
): OperatorQueueItem["readiness"] {
  const label = builder.readinessLabel.toLowerCase();
  if (builder.projectCount === 0) {
    return "blocked";
  }
  if (label.includes("private")) {
    return "private";
  }
  if (label.includes("ready") && builder.updateCount > 0) {
    return "ready";
  }
  return "needs-review";
}

function getQueueRisk(builder: BuilderCandidate): OperatorQueueItem["risk"] {
  if (builder.projectCount === 0) {
    return "high";
  }
  if (builder.updateCount === 0 || builder.vouchCount === 0) {
    return "medium";
  }
  return "low";
}

function getTrustGap(builder: BuilderCandidate) {
  if (builder.projectCount === 0) {
    return "No inspectable project yet.";
  }
  if (builder.updateCount === 0) {
    return "Project exists, but there is no dated evidence trail.";
  }
  if (builder.vouchCount === 0) {
    return "Evidence exists, but no outside validation is attached.";
  }
  return builder.featuredReason || "Ready for operator inspection.";
}

function toQueueItem(builder: BuilderCandidate): OperatorQueueItem {
  return {
    id: builder.uid,
    builder: builder.name,
    project:
      builder.projectCount > 0
        ? `${builder.projectCount} project${builder.projectCount === 1 ? "" : "s"}`
        : "No project",
    trustGap: getTrustGap(builder),
    readiness: getQueueReadiness(builder),
    risk: getQueueRisk(builder),
    lastActivity: `${builder.updateCount} update${builder.updateCount === 1 ? "" : "s"} / ${builder.vouchCount} vouch${builder.vouchCount === 1 ? "" : "es"}`,
    score: builder.projectCount + builder.updateCount + builder.vouchCount,
  };
}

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
  const [, setActionLoading] = useState<string | null>(null);
  const [selectedBuilder, setSelectedBuilder] =
    useState<BuilderCandidate | null>(null);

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
  const queueItems = filteredCandidates.map(toQueueItem);
  const selectedQueueItem = selectedBuilder
    ? toQueueItem(selectedBuilder)
    : undefined;

  return (
    <div className="min-h-dvh bg-background">
      <div className="relative mx-auto max-w-6xl px-6 py-8">
        {/* Header */}
        <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-secondary">
              Operator review
            </p>
            <h1 className="mt-2 text-[24px] font-semibold text-foreground">
              Trust-gap queue
            </h1>
          </div>
          <p className="max-w-xl text-sm leading-6 text-foreground-secondary">
            Review builders by proof gaps, readiness, risk, and recent evidence.
            Every row should end in a safe inspection decision.
          </p>
        </header>

        {/* Filters */}
        <div className="mb-5 rounded-card border border-glass-border bg-background p-4">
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
                className="h-10 w-full rounded-xl border border-glass-border bg-surface-elevated pl-10 pr-4 text-sm text-foreground placeholder:text-foreground-secondary focus:border-primary/40 focus:outline-none"
              />
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="flex h-10 items-center gap-2 rounded-xl border border-glass-border bg-surface-elevated px-4 text-sm text-foreground-secondary transition-colors hover:text-foreground"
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

          {showFilters && (
            <div className="mt-4 flex flex-wrap gap-3 border-t border-glass-border pt-4">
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
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                      selectedSkills.includes(skill)
                        ? "border-primary/30 bg-primary/10 text-primary"
                        : "border-glass-border bg-surface-elevated text-foreground-secondary hover:text-foreground"
                    }`}
                  >
                    {skill}
                  </button>
                ))}
              </div>

              <select
                value={selectedAvailability}
                onChange={(e) => setSelectedAvailability(e.target.value)}
                className="h-8 rounded-lg border border-glass-border bg-surface-elevated px-3 text-xs text-foreground focus:outline-none"
              >
                <option value="">Any availability</option>
                {AVAILABILITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <button
                onClick={() => setCohortOnly(!cohortOnly)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  cohortOnly
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-glass-border bg-surface-elevated text-foreground-secondary hover:text-foreground"
                }`}
              >
                Cohort only
              </button>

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
        <div className="mb-5 flex gap-1 rounded-xl border border-glass-border bg-background p-1">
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
                  ? "bg-surface-elevated text-foreground shadow-sm"
                  : "text-foreground-secondary hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Builder queue */}
        {loading ? (
          <div className="flex h-64 items-center justify-center rounded-card border border-glass-border bg-background">
            <Loader2
              size={24}
              strokeWidth={1.5}
              className="animate-spin text-foreground-secondary"
            />
          </div>
        ) : filteredCandidates.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center rounded-card border border-glass-border bg-background text-center">
            <p className="text-foreground-secondary">No builders found</p>
            <p className="mt-1 text-sm text-foreground-secondary">
              Try adjusting your filters
            </p>
          </div>
        ) : (
          <OperatorQueueTable
            items={queueItems}
            activeId={selectedBuilder?.uid}
            onInspect={(item) => {
              const builder = filteredCandidates.find(
                (candidate) => candidate.uid === item.id,
              );
              if (!builder) {
                return;
              }
              setSelectedBuilder(builder);
              void recordInteraction(builder.uid, "viewed");
            }}
          />
        )}

        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatCard label="Total builders" value={candidates.length} />
          <StatCard label="Viewed" value={viewedCount} />
          <StatCard label="Interested" value={interestedCount} accent />
          <StatCard label="Saved" value={savedCount} />
        </div>
      </div>

      {selectedBuilder && selectedQueueItem && (
        <EvidenceReviewDrawer
          open={Boolean(selectedBuilder)}
          onOpenChange={(open) => {
            if (!open) {
              setSelectedBuilder(null);
            }
          }}
          title={selectedBuilder.name}
          source={selectedBuilder.handle}
          provenance={
            selectedBuilder.githubUsername
              ? `GitHub connected as ${selectedBuilder.githubUsername}`
              : "Public Buffalo profile"
          }
          visibility="public"
          contribution={`${selectedBuilder.projectCount} project${selectedBuilder.projectCount === 1 ? "" : "s"}, ${selectedBuilder.updateCount} update${selectedBuilder.updateCount === 1 ? "" : "s"}, ${selectedBuilder.vouchCount} vouch${selectedBuilder.vouchCount === 1 ? "" : "es"}`}
          risk={
            selectedQueueItem.risk === "low"
              ? undefined
              : getTrustGap(selectedBuilder)
          }
          actions={
            <>
              <Button
                asChild
                size="sm"
                rightIcon={<ExternalLink aria-hidden />}
              >
                <Link
                  href={`/b/${selectedBuilder.handle}`}
                  onClick={() =>
                    void recordInteraction(selectedBuilder.uid, "viewed")
                  }
                >
                  Open proof
                </Link>
              </Button>
              <Button
                size="sm"
                variant={
                  hasInteraction(selectedBuilder.uid, "interested")
                    ? "primary"
                    : "secondary"
                }
                onClick={() =>
                  void (hasInteraction(selectedBuilder.uid, "interested")
                    ? removeInteraction(selectedBuilder.uid, "interested")
                    : recordInteraction(selectedBuilder.uid, "interested"))
                }
              >
                {hasInteraction(selectedBuilder.uid, "interested")
                  ? "Interested"
                  : "Mark interested"}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  void (hasInteraction(selectedBuilder.uid, "saved")
                    ? removeInteraction(selectedBuilder.uid, "saved")
                    : recordInteraction(selectedBuilder.uid, "saved"))
                }
              >
                {hasInteraction(selectedBuilder.uid, "saved")
                  ? "Saved"
                  : "Save"}
              </Button>
            </>
          }
        />
      )}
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
      className={`rounded-card border p-4 ${
        accent
          ? "border-primary/20 bg-primary/5"
          : "border-glass-border bg-background"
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
