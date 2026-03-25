"use client";

import { IconChartBar } from "@tabler/icons-react";
import Link from "next/link";

import { ComingSoon } from "@/components/ui-next/ComingSoon";
import type { Builder } from "@/types/accelerator";

interface DashboardMetricCardProps {
  builder: Builder;
}

export function DashboardMetricCard({ builder }: DashboardMetricCardProps) {
  const hasMetric = !!builder.metricLabel?.trim();

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-3">
      <div className="flex items-center gap-2">
        <IconChartBar size={16} className="text-muted-foreground" />
        <h3 className="text-sm font-semibold text-foreground">Impact Metric</h3>
      </div>

      {hasMetric ? (
        <div>
          <p className="text-2xl font-bold text-foreground">
            {builder.metricValue}
          </p>
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
            {builder.metricLabel}
          </p>
        </div>
      ) : (
        <div>
          <p className="text-xs text-muted-foreground">
            Add a key metric to show impact on your proof page.
          </p>
          <Link
            href="/dashboard/settings"
            className="mt-2 inline-block text-xs text-primary hover:text-primary/80 transition-colors no-underline"
          >
            Add metric in settings &rarr;
          </Link>
        </div>
      )}

      <ComingSoon label="Metric history chart" />
    </div>
  );
}
