"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { useDashboardData } from "../hooks/useDashboardData";

import {
  Button,
  MetricTile,
  PageHeader,
  PageShell,
  Skeleton,
  Surface,
} from "@/components/ui-next";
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
      <PageShell contentClassName="max-w-[1100px]">
        <Skeleton variant="card" className="h-[360px] max-w-[1100px]" />
      </PageShell>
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
  const metrics: Array<{ label: string; value: string | number }> = [
    { label: "Work seen", value: totalViews },
    { label: "Seen this week", value: thisWeekViews },
    { label: "Live projects", value: publicProjects.length },
    { label: "Recent updates", value: workEntries.length },
    { label: "Vouches", value: vouches.length },
    { label: "Demo clicks", value: demoClicks },
    { label: "GitHub clicks", value: githubClicks },
  ];

  return (
    <PageShell contentClassName="max-w-[1100px]">
      <PageHeader
        eyebrow="Analytics"
        title="See who cared."
        description="Visibility signals that show whether your work is being opened, clicked, and remembered."
      />
      <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-4">
        {metrics.map(({ label, value }) => (
          <MetricTile key={label} value={value} label={label} />
        ))}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_1fr]">
        <Surface variant="panel" radius="lg" padding="lg">
          <h2 className="text-lg font-semibold text-foreground">Visibility</h2>
          <div className="mt-4 space-y-3">
            <Surface
              variant="solid"
              radius="sm"
              padding="md"
              className="flex items-center justify-between gap-4"
            >
              <span className="text-sm text-foreground-secondary">
                Weekly trend
              </span>
              <span className="text-sm font-semibold text-foreground">
                {trendLabel}
              </span>
            </Surface>
            <Surface
              variant="solid"
              radius="sm"
              padding="md"
              className="flex items-center justify-between gap-4"
            >
              <span className="text-sm text-foreground-secondary">
                Top referrer
              </span>
              <span className="max-w-[220px] truncate text-sm font-semibold text-foreground">
                {topReferrerLabel}
              </span>
            </Surface>
          </div>
        </Surface>

        <Surface variant="panel" radius="lg" padding="lg">
          <h2 className="text-lg font-semibold text-foreground">Suggestion</h2>
          <p className="mt-2 text-sm text-foreground-secondary">
            {publicProjects.length === 0
              ? "Publish or link-share one project before sending applications."
              : totalViews === 0
                ? "Share your strongest project page with one real reviewer, then come back here to see what they opened."
                : "Use referrer and click signals to decide which page to lead with in applications."}
          </p>
          {builder?.handle && (
            <Button asChild variant="secondary" className="mt-4">
              <Link href={`/b/${builder.handle}`}>Open public page</Link>
            </Button>
          )}
        </Surface>
      </div>
    </PageShell>
  );
}
