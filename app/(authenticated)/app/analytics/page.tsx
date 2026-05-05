"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { useDashboardData } from "../hooks/useDashboardData";

import { Button, GlassCard, Skeleton } from "@/components/ui-next";
import { getIdToken } from "@/lib/getIdToken";

interface ClickStats {
  demoClicks: number;
  githubClicks: number;
}

interface ViewStats {
  totalViews: number;
  viewsByDay: Record<string, number>;
  topReferrers: Record<string, number>;
}

interface ProfileViewTrend {
  thisWeekViews: number;
  lastWeekViews: number;
  trend: "up" | "down" | "neutral";
  trendPercent: number;
}

export default function AppAnalyticsPage() {
  const { viewState, builder, projects, workEntries, vouches } =
    useDashboardData();
  const [clickStats, setClickStats] = useState<ClickStats | null>(null);
  const [viewStats, setViewStats] = useState<ViewStats | null>(null);
  const [viewTrend, setViewTrend] = useState<ProfileViewTrend | null>(null);

  useEffect(() => {
    if (!builder?.handle) {
      return;
    }

    const fetchAnalytics = async () => {
      try {
        const token = await getIdToken();
        if (!token) {
          return;
        }

        const headers = { Authorization: `Bearer ${token}` };
        const [clicksRes, viewsRes, trendRes] = await Promise.all([
          fetch(
            `/api/analytics/clicks?handle=${encodeURIComponent(builder.handle)}`,
            { headers },
          ),
          fetch(
            `/api/analytics/views?handle=${encodeURIComponent(builder.handle)}`,
            { headers },
          ),
          fetch("/api/me/profile-views", { headers }),
        ]);

        if (clicksRes.ok) {
          const data = (await clicksRes.json()) as ClickStats;
          setClickStats(data);
        }
        if (viewsRes.ok) {
          const data = (await viewsRes.json()) as ViewStats;
          setViewStats(data);
        }
        if (trendRes.ok) {
          const data = (await trendRes.json()) as ProfileViewTrend;
          setViewTrend(data);
        }
      } catch {
        // Silently fail — we'll show 0s
      }
    };

    void fetchAnalytics();
  }, [builder?.handle]);

  if (viewState === "loading") {
    return (
      <div className="px-4 py-8 sm:px-8 md:pl-24">
        <Skeleton variant="card" className="h-[360px] max-w-[1100px]" />
      </div>
    );
  }

  const publicProjects = projects.filter(
    (project) => project.privacy === "public" || project.privacy === "link",
  );
  const demoClicks = clickStats?.demoClicks ?? 0;
  const githubClicks = clickStats?.githubClicks ?? 0;
  const totalViews = viewStats?.totalViews ?? 0;
  const thisWeekViews = viewTrend?.thisWeekViews ?? 0;
  const topReferrers = Object.entries(viewStats?.topReferrers ?? {});
  const topReferrerLabel =
    topReferrers.length > 0 ? topReferrers[0]![0] : "No referrers yet";
  const trendLabel =
    viewTrend && viewTrend.trend !== "neutral"
      ? `${viewTrend.trend === "up" ? "+" : "-"}${viewTrend.trendPercent}% vs last week`
      : "No weekly change yet";

  return (
    <div className="min-h-screen px-4 py-8 sm:px-8 md:pl-24">
      <div className="mx-auto max-w-[1100px]">
        <h1 className="text-[28px] font-bold text-[#EAEDF3]">Analytics</h1>
        <p className="mt-1 text-sm text-[#8B8FA5]">
          Signals that show whether your proof is working.
        </p>
        <div className="mt-6 grid gap-4 md:grid-cols-3 lg:grid-cols-6">
          {[
            ["Page views", totalViews],
            ["Views this week", thisWeekViews],
            ["Projects shareable", publicProjects.length],
            ["Evidence entries", workEntries.length],
            ["Vouches", vouches.length],
            ["Demo clicks", demoClicks],
            ["GitHub clicks", githubClicks],
          ].map(([label, value]) => (
            <GlassCard key={label} animated={false}>
              <p className="text-3xl font-bold text-[#EAEDF3]">{value}</p>
              <p className="mt-1 text-sm text-[#8B8FA5]">{label}</p>
            </GlassCard>
          ))}
        </div>
        <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_1fr]">
          <GlassCard animated={false}>
            <h2 className="text-lg font-semibold text-[#EAEDF3]">
              Proof reach
            </h2>
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between gap-4 rounded-[14px] border border-[#FFFFFF10] bg-[#FFFFFF05] px-4 py-3">
                <span className="text-sm text-[#8B8FA5]">Weekly trend</span>
                <span className="text-sm font-semibold text-[#EAEDF3]">
                  {trendLabel}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 rounded-[14px] border border-[#FFFFFF10] bg-[#FFFFFF05] px-4 py-3">
                <span className="text-sm text-[#8B8FA5]">Top referrer</span>
                <span className="max-w-[220px] truncate text-sm font-semibold text-[#EAEDF3]">
                  {topReferrerLabel}
                </span>
              </div>
            </div>
          </GlassCard>

          <GlassCard animated={false}>
            <h2 className="text-lg font-semibold text-[#EAEDF3]">Suggestion</h2>
            <p className="mt-2 text-sm text-[#8B8FA5]">
              {publicProjects.length === 0
                ? "Publish or link-share one project before sending applications."
                : totalViews === 0
                  ? "Share your strongest project page with one real reviewer, then come back here to see what they opened."
                  : "Use the referrer and click signals to decide which proof link to lead with in applications."}
            </p>
            {builder?.handle && (
              <Button asChild variant="secondary" className="mt-4">
                <Link href={`/b/${builder.handle}`}>Open public page</Link>
              </Button>
            )}
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
