"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import type {
  Builder,
  Opportunity,
  WeeklyMilestone,
} from "@/types/accelerator";
import { OpportunityCard } from "./OpportunityCard";

interface ViewStats {
  totalViews: number;
  viewsByDay: Record<string, number>;
  topReferrers: Record<string, number>;
}

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

interface PostCohortDashboardProps {
  builder: Builder;
  displayName: string;
  milestones: WeeklyMilestone[];
  opportunities: Opportunity[];
}

export function PostCohortDashboard({
  builder,
  displayName,
  milestones,
  opportunities,
}: PostCohortDashboardProps) {
  const [copied, setCopied] = useState(false);
  const [embedCopied, setEmbedCopied] = useState(false);
  const [viewStats, setViewStats] = useState<ViewStats | null>(null);

  const proofUrl = `buffaloprojects.com/b/${builder.handle}`;

  useEffect(() => {
    let cancelled = false;
    async function fetchViews() {
      try {
        const token = await getIdToken();
        if (!token || cancelled) return;
        const res = await fetch(
          `/api/analytics/views?handle=${encodeURIComponent(builder.handle)}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (res.ok && !cancelled) {
          const data = (await res.json()) as ViewStats;
          setViewStats(data);
        }
      } catch {
        // Silently fail — stats are non-critical
      }
    }
    void fetchViews();
    return () => {
      cancelled = true;
    };
  }, [builder.handle]);
  const fullProofUrl = `https://buffaloprojects.com/b/${builder.handle}`;

  const hasGithub = !!builder.githubUsername?.trim();
  const hasMonitoredUrl = !!builder.projectUrl?.trim();
  const hasMetric = !!builder.metricLabel?.trim();

  const matchedOpportunities = opportunities
    .filter((opp) => opp.tags.some((t) => builder.tags.includes(t)))
    .slice(0, 3);

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(fullProofUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: do nothing
    }
  };

  const handleEmbed = async () => {
    const embedCode = `<a href="${fullProofUrl}" target="_blank" rel="noopener noreferrer">Built with Buffalo</a>`;
    try {
      await navigator.clipboard.writeText(embedCode);
      setEmbedCopied(true);
      setTimeout(() => setEmbedCopied(false), 2000);
    } catch {
      // Fallback: do nothing
    }
  };

  return (
    <div className="flex flex-col text-foreground selection:bg-primary/20 md:h-[calc(100vh-62px)] md:overflow-hidden">
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl space-y-8 px-6 py-12 md:px-8 md:py-16">
          {/* Header */}
          <div>
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
              Your proof page is live.
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {milestones.length} milestones shipped. Keep building,{" "}
              {displayName}.
            </p>
          </div>

          {/* Proof Page Hero Card */}
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            {/* Preview area */}
            <div className="relative bg-gradient-to-br from-primary/[0.06] to-card p-8 md:p-10">
              <div className="space-y-3">
                {builder.avatarUrl && (
                  <div className="h-12 w-12 rounded-full bg-muted overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={builder.avatarUrl}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <div>
                  <p className="text-lg font-semibold text-foreground">
                    {builder.name}
                  </p>
                  {builder.oneLiner && (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {builder.oneLiner}
                    </p>
                  )}
                </div>
                {builder.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {builder.tags.slice(0, 5).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-secondary border border-border px-2 py-0.5 text-[10px] text-muted-foreground"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
                {builder.metricLabel && builder.metricValue && (
                  <div className="pt-2">
                    <p className="text-xl font-bold text-foreground">
                      {builder.metricValue}
                    </p>
                    <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                      {builder.metricLabel}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* URL + Actions */}
            <div className="flex flex-col gap-3 border-t border-border px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground font-mono">
                {proofUrl}
              </p>
              <div className="flex items-center gap-2">
                <Link
                  href={`/b/${builder.handle}`}
                  className="rounded-lg bg-primary px-4 py-2 text-xs font-medium text-foreground hover:brightness-110 transition-all"
                >
                  View proof page
                </Link>
                <button
                  onClick={() => void handleShare()}
                  className="rounded-lg border border-border bg-card px-4 py-2 text-xs text-muted-foreground hover:text-foreground hover:border-border-hover transition-all"
                >
                  {copied ? "Copied!" : "Share"}
                </button>
                <button
                  onClick={() => void handleEmbed()}
                  className="rounded-lg border border-border bg-card px-4 py-2 text-xs text-muted-foreground hover:text-foreground hover:border-border-hover transition-all"
                >
                  {embedCopied ? "Copied!" : "Get embed"}
                </button>
              </div>
            </div>
          </div>

          {/* Proof Page Views */}
          <div className="rounded-xl border border-border bg-card p-6 space-y-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              Proof page views
            </p>
            {viewStats ? (
              <>
                <p className="text-2xl font-bold text-foreground">
                  {viewStats.totalViews}
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    {viewStats.totalViews === 1 ? "view" : "views"} this week
                  </span>
                </p>
                {Object.keys(viewStats.topReferrers).length > 0 && (
                  <div className="pt-1">
                    <p className="text-[10px] font-mono uppercase tracking-wider text-foreground/30 mb-1.5">
                      Top referrers
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(viewStats.topReferrers).map(
                        ([domain, count]) => (
                          <span
                            key={domain}
                            className="rounded-full bg-secondary border border-border px-2.5 py-0.5 text-xs text-muted-foreground"
                          >
                            {domain}{" "}
                            <span className="text-foreground/30">
                              ({count})
                            </span>
                          </span>
                        ),
                      )}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Loading view stats...
              </p>
            )}
          </div>

          {/* Keep It Alive */}
          <div className="rounded-xl border border-border bg-card p-6 space-y-4">
            <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              Keep it alive
            </p>
            <p className="text-xs text-muted-foreground">
              Connect integrations to auto-update your proof page.
            </p>

            <div className="space-y-3">
              {/* GitHub integration */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {hasGithub ? (
                    <span className="text-success text-sm">&#10003;</span>
                  ) : (
                    <span className="text-muted-foreground text-sm">
                      &#9675;
                    </span>
                  )}
                  <span
                    className={`text-sm ${hasGithub ? "text-muted-foreground" : "text-muted-foreground"}`}
                  >
                    Connect GitHub — auto-updates tech stack and activity
                  </span>
                </div>
                {!hasGithub && (
                  <span className="shrink-0 text-[10px] text-foreground/30">
                    Coming soon
                  </span>
                )}
              </div>

              {/* URL monitoring */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {hasMonitoredUrl ? (
                    <span className="text-success text-sm">&#10003;</span>
                  ) : (
                    <span className="text-muted-foreground text-sm">
                      &#9675;
                    </span>
                  )}
                  <span
                    className={`text-sm ${hasMonitoredUrl ? "text-muted-foreground" : "text-muted-foreground"}`}
                  >
                    Set a URL to monitor — we&apos;ll check if your site is live
                  </span>
                </div>
                <Link
                  href="/dashboard/settings"
                  className="shrink-0 text-xs text-primary hover:text-primary transition-colors"
                >
                  {hasMonitoredUrl ? "Change" : "Edit in settings"} →
                </Link>
              </div>

              {/* Metric */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {hasMetric ? (
                    <span className="text-success text-sm">&#10003;</span>
                  ) : (
                    <span className="text-muted-foreground text-sm">
                      &#9675;
                    </span>
                  )}
                  <span
                    className={`text-sm ${hasMetric ? "text-muted-foreground" : "text-muted-foreground"}`}
                  >
                    {hasMetric
                      ? `Update your metric — ${builder.metricLabel}: ${builder.metricValue ?? "not set"}`
                      : "Add a key metric to your proof page"}
                  </span>
                </div>
                <Link
                  href="/dashboard/settings"
                  className="shrink-0 text-xs text-primary hover:text-primary transition-colors"
                >
                  {hasMetric ? "Update" : "Edit in settings"} →
                </Link>
              </div>
            </div>
          </div>

          {/* Matched Opportunities */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                Matched opportunities
              </p>
              {opportunities.length > 3 && (
                <Link
                  href="/opportunities"
                  className="text-[10px] text-muted-foreground hover:text-primary transition-colors"
                >
                  Browse all →
                </Link>
              )}
            </div>

            {matchedOpportunities.length > 0 ? (
              <div className="space-y-2">
                {matchedOpportunities.map((opp) => (
                  <OpportunityCard
                    key={opp.id}
                    opportunity={opp}
                    matchedTags={builder.tags.filter((t) =>
                      opp.tags.includes(t),
                    )}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border bg-card p-4">
                <p className="text-xs text-muted-foreground">
                  No opportunities matched your tags yet. New ones are posted
                  regularly.
                </p>
                <Link
                  href="/opportunities"
                  className="mt-2 inline-block text-xs text-primary hover:text-primary transition-colors"
                >
                  Browse all opportunities →
                </Link>
              </div>
            )}
          </div>

          {/* Community Stats */}
          <div className="rounded-xl border border-border bg-card p-6 space-y-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              Community
            </p>
            <p className="text-sm text-muted-foreground">
              This week across Buffalo builders:
            </p>
            <div className="flex items-center gap-6">
              <div>
                <p className="text-lg font-bold text-foreground">
                  {milestones.length}
                </p>
                <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                  milestones shipped
                </p>
              </div>
              <div className="h-8 w-px bg-secondary" />
              <div>
                <p className="text-lg font-bold text-foreground">
                  {opportunities.length}
                </p>
                <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                  opportunities posted
                </p>
              </div>
            </div>
            <Link
              href="/builders"
              className="inline-block text-xs text-primary hover:text-primary transition-colors pt-1"
            >
              See all builders →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
