"use client";

import { m } from "framer-motion";
import { IconEye } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { ResponsiveContainer, AreaChart, Area, Tooltip, XAxis } from "recharts";

import { liftHover } from "@/lib/animations";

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

interface DashboardViewsCardProps {
  handle: string;
}

export function DashboardViewsCard({ handle }: DashboardViewsCardProps) {
  const [stats, setStats] = useState<ViewStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function fetchViews() {
      try {
        const token = await getIdToken();
        if (!token || cancelled) {
          return;
        }
        const res = await fetch(
          `/api/analytics/views?handle=${encodeURIComponent(handle)}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (res.ok && !cancelled) {
          const data = (await res.json()) as ViewStats;
          setStats(data);
        }
      } catch {
        // Non-critical
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    void fetchViews();
    return () => {
      cancelled = true;
    };
  }, [handle]);

  // Build 7-day sparkline data
  const chartData = (() => {
    if (!stats?.viewsByDay) {
      return [];
    }
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (6 - i));
      const key = d.toISOString().slice(0, 10);
      return {
        day: d.toLocaleDateString("en-US", { weekday: "short" }),
        views: stats.viewsByDay[key] ?? 0,
      };
    });
  })();

  return (
    <m.div
      {...liftHover}
      className="rounded-xl border border-border bg-card p-5 space-y-3"
    >
      <div className="flex items-center gap-2">
        <IconEye size={16} className="text-muted-foreground" />
        <h3 className="text-sm font-semibold text-foreground">
          Views & Discovery
        </h3>
      </div>

      {loading ? (
        <div className="h-16 rounded-lg bg-surface animate-pulse" />
      ) : stats ? (
        <>
          <div className="flex items-baseline gap-2">
            <p className="text-2xl font-bold text-foreground">
              {stats.totalViews}
            </p>
            <span className="text-xs text-muted-foreground">
              {stats.totalViews === 1 ? "view" : "views"} this week
            </span>
          </div>

          {/* Sparkline */}
          {chartData.length > 0 && (
            <div className="h-16">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="viewsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="hsl(var(--primary))"
                        stopOpacity={0.2}
                      />
                      <stop
                        offset="100%"
                        stopColor="hsl(var(--primary))"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="day" hide />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="views"
                    stroke="hsl(var(--primary))"
                    strokeWidth={1.5}
                    fill="url(#viewsFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Top referrers */}
          {Object.keys(stats.topReferrers).length > 0 && (
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-1.5">
                Top referrers
              </p>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(stats.topReferrers).map(([domain, count]) => (
                  <span
                    key={domain}
                    className="rounded-full bg-secondary border border-border px-2 py-0.5 text-[10px] text-muted-foreground"
                  >
                    {domain} ({count})
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <p className="text-xs text-muted-foreground">
          No view data yet. Share your project page to start tracking.
        </p>
      )}
    </m.div>
  );
}
