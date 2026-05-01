"use client";

import dynamic from "next/dynamic";

const ActivityHeatmap = dynamic(
  () =>
    import("./ActivityHeatmap").then((m) => ({ default: m.ActivityHeatmap })),
  {
    ssr: false,
    loading: () => (
      <div className="h-16 animate-pulse rounded-lg bg-glass-fill-elevated" />
    ),
  },
);

interface Props {
  milestones: Array<{ week: 1 | 2 | 3 | 4 | 5; submittedAt: Date }>;
  commitActivity?: number[];
}

export function ActivityHeatmapWrapper({ milestones, commitActivity }: Props) {
  return (
    <ActivityHeatmap milestones={milestones} commitActivity={commitActivity} />
  );
}
