"use client";

import { HeatmapRect } from "@visx/heatmap";
import { ParentSize } from "@visx/responsive";
import { scaleLinear } from "@visx/scale";
import { useTooltip, TooltipWithBounds } from "@visx/tooltip";
import { useState, useCallback, useMemo } from "react";

interface Milestone {
  week: 1 | 2 | 3 | 4 | 5;
  submittedAt: Date;
}

export interface ActivityHeatmapProps {
  milestones: Milestone[];
  totalWeeks?: number;
  /** 52-week commit activity from GitHub (most recent last) */
  commitActivity?: number[];
}

interface BinDatum {
  bin: number;
  count: number;
  date: Date | null;
}

interface BinData {
  bin: number;
  bins: BinDatum[];
}

// ── 52-week GitHub Commit Heatmap ─────────────────────────────────

function CommitHeatmapInner({
  commitActivity,
  width,
}: {
  commitActivity: number[];
  width: number;
}) {
  const {
    tooltipOpen,
    tooltipLeft,
    tooltipTop,
    tooltipData,
    showTooltip,
    hideTooltip,
  } = useTooltip<{ commits: number; weekLabel: string }>();

  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const gap = 2;
  const cellSize = Math.min(12, (width - gap * 51) / 52);
  const gridWidth = cellSize * 52 + gap * 51;

  // Month labels derived from current date
  const monthLabels = useMemo(() => {
    const labels: Array<{ label: string; x: number }> = [];
    const now = new Date();
    for (let i = 0; i < 52; i++) {
      const weekDate = new Date(now.getTime() - (51 - i) * 7 * 86400000);
      if (i === 0 || weekDate.getDate() <= 7) {
        labels.push({
          label: weekDate.toLocaleDateString("en-US", { month: "short" }),
          x: i * (cellSize + gap),
        });
      }
    }
    return labels;
  }, [cellSize, gap]);

  const getColor = (count: number, hovered: boolean) => {
    if (count === 0) {
      return `hsl(var(--muted)${hovered ? " / 0.7" : ""})`;
    }
    if (count <= 3) {
      return `hsl(var(--primary) / ${hovered ? "0.35" : "0.25"})`;
    }
    if (count <= 9) {
      return `hsl(var(--primary) / ${hovered ? "0.6" : "0.5"})`;
    }
    return `hsl(var(--primary)${hovered ? " / 0.85" : ""})`;
  };

  const getWeekLabel = (idx: number) => {
    const now = new Date();
    const weekStart = new Date(now.getTime() - (51 - idx) * 7 * 86400000);
    return `week of ${weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
  };

  return (
    <div className="relative w-full">
      {/* Month labels */}
      <div className="relative h-4 mb-1" style={{ width: gridWidth }}>
        {monthLabels.map((m, i) => (
          <span
            key={i}
            className="absolute text-[9px] font-mono text-foreground/30"
            style={{ left: m.x }}
          >
            {m.label}
          </span>
        ))}
      </div>

      {/* Cells */}
      <div
        className="flex"
        style={{ gap: `${gap}px`, width: gridWidth }}
      >
        {commitActivity.map((count, idx) => (
          <div
            key={idx}
            style={{
              width: cellSize,
              height: cellSize,
              borderRadius: 2,
              backgroundColor: getColor(count, hoveredIdx === idx),
              transition: "background-color 150ms ease",
              cursor: "pointer",
            }}
            onMouseEnter={(e) => {
              setHoveredIdx(idx);
              const rect = e.currentTarget.getBoundingClientRect();
              const parent = e.currentTarget
                .closest(".relative")
                ?.getBoundingClientRect();
              if (parent) {
                showTooltip({
                  tooltipData: { commits: count, weekLabel: getWeekLabel(idx) },
                  tooltipLeft: rect.left - parent.left + rect.width / 2,
                  tooltipTop: rect.top - parent.top - 8,
                });
              }
            }}
            onMouseLeave={() => {
              setHoveredIdx(null);
              hideTooltip();
            }}
          />
        ))}
      </div>

      {/* Tooltip */}
      {tooltipOpen && tooltipData && (
        <TooltipWithBounds
          left={tooltipLeft}
          top={tooltipTop}
          style={{
            position: "absolute",
            backgroundColor: "hsl(var(--card))",
            border: "1px solid hsl(var(--border))",
            borderRadius: "6px",
            padding: "6px 10px",
            fontSize: "11px",
            color: "hsl(var(--foreground))",
            pointerEvents: "none",
            whiteSpace: "nowrap",
            zIndex: 1070,
          }}
        >
          {tooltipData.commits} commit{tooltipData.commits !== 1 ? "s" : ""} · {tooltipData.weekLabel}
        </TooltipWithBounds>
      )}
    </div>
  );
}

// ── 5-week Milestone Heatmap (existing) ───────────────────────────

function MilestoneHeatmapInner({
  milestones,
  totalWeeks = 5,
  width,
}: { milestones: Milestone[]; totalWeeks?: number; width: number }) {
  const {
    tooltipOpen,
    tooltipLeft,
    tooltipTop,
    tooltipData,
    showTooltip,
    hideTooltip,
  } = useTooltip<{ week: number; date: Date | null }>();

  const [hoveredWeek, setHoveredWeek] = useState<number | null>(null);

  const milestoneByWeek = new Map<number, Milestone>();
  for (const m of milestones) {
    milestoneByWeek.set(m.week, m);
  }

  const gap = 4;
  const cellHeight = 40;
  const cellWidth = Math.min(60, (width - gap * (totalWeeks - 1)) / totalWeeks);
  const gridWidth = cellWidth * totalWeeks + gap * (totalWeeks - 1);

  const binData: BinData[] = [
    {
      bin: 0,
      bins: Array.from({ length: totalWeeks }, (_, i) => {
        const week = i + 1;
        const m = milestoneByWeek.get(week);
        return { bin: i, count: m ? 1 : 0, date: m ? m.submittedAt : null };
      }),
    },
  ];

  const xScale = scaleLinear<number>({
    domain: [0, totalWeeks],
    range: [0, gridWidth],
  });

  const yScale = scaleLinear<number>({
    domain: [0, 1],
    range: [0, cellHeight],
  });

  const handleMouseEnter = useCallback(
    (week: number, date: Date | null, left: number, top: number) => {
      setHoveredWeek(week);
      showTooltip({
        tooltipData: { week, date },
        tooltipLeft: left,
        tooltipTop: top,
      });
    },
    [showTooltip],
  );

  const handleMouseLeave = useCallback(() => {
    setHoveredWeek(null);
    hideTooltip();
  }, [hideTooltip]);

  return (
    <div className="relative" style={{ width: gridWidth }}>
      <svg width={gridWidth} height={cellHeight}>
        <HeatmapRect<BinData, BinDatum>
          data={binData}
          xScale={(columnIndex: number) => xScale(columnIndex) ?? 0}
          yScale={(rowIndex: number) => yScale(rowIndex) ?? 0}
          colorScale={() => "transparent"}
          binWidth={cellWidth}
          binHeight={cellHeight}
          gap={gap}
          bins={(d: BinData) => d.bins}
          count={(d: BinDatum) => d.count}
        >
          {(heatmap) =>
            heatmap.map((bins) =>
              bins.map((bin) => {
                const weekNum = bin.column + 1;
                const milestone = milestoneByWeek.get(weekNum);
                const isFilled = !!milestone;
                const isHovered = hoveredWeek === weekNum;

                return (
                  <rect
                    key={`cell-${bin.column}`}
                    x={bin.x}
                    y={bin.y}
                    width={bin.width}
                    height={bin.height}
                    rx={4}
                    ry={4}
                    fill={
                      isFilled
                        ? `hsl(var(--primary)${isHovered ? " / 0.85" : ""})`
                        : `hsl(var(--muted)${isHovered ? " / 0.7" : ""})`
                    }
                    style={{
                      transition: "fill 150ms ease",
                      cursor: "pointer",
                    }}
                    onMouseEnter={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const parent = e.currentTarget
                        .closest(".relative")
                        ?.getBoundingClientRect();
                      if (parent) {
                        handleMouseEnter(
                          weekNum,
                          milestone?.submittedAt ?? null,
                          rect.left - parent.left + rect.width / 2,
                          rect.top - parent.top - 8,
                        );
                      }
                    }}
                    onMouseLeave={handleMouseLeave}
                  />
                );
              }),
            )
          }
        </HeatmapRect>
      </svg>

      <div
        className="flex"
        style={{ width: gridWidth, gap: `${gap}px`, marginTop: "4px" }}
      >
        {Array.from({ length: totalWeeks }, (_, i) => (
          <span
            key={i}
            className="text-[10px] font-mono text-muted-foreground text-center"
            style={{ width: cellWidth }}
          >
            W{i + 1}
          </span>
        ))}
      </div>

      {milestones.length === 0 && (
        <p className="text-xs text-muted-foreground mt-2">
          Your first milestone lights this up
        </p>
      )}

      {tooltipOpen && tooltipData && (
        <TooltipWithBounds
          left={tooltipLeft}
          top={tooltipTop}
          style={{
            position: "absolute",
            backgroundColor: "hsl(var(--card))",
            border: "1px solid hsl(var(--border))",
            borderRadius: "6px",
            padding: "6px 10px",
            fontSize: "11px",
            color: "hsl(var(--foreground))",
            pointerEvents: "none",
            whiteSpace: "nowrap",
            zIndex: 1070,
          }}
        >
          {tooltipData.date
            ? `Week ${tooltipData.week} · Submitted ${tooltipData.date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
            : `Week ${tooltipData.week} · Not yet`}
        </TooltipWithBounds>
      )}
    </div>
  );
}

// ── Exported Component ────────────────────────────────────────────

export function ActivityHeatmap(props: ActivityHeatmapProps) {
  const hasCommitActivity =
    props.commitActivity && props.commitActivity.some((c) => c > 0);

  return (
    <div className="w-full">
      <ParentSize>
        {({ width }: { width: number }) => {
          if (width <= 0) {
            return null;
          }
          if (hasCommitActivity) {
            return (
              <CommitHeatmapInner
                commitActivity={props.commitActivity!}
                width={width}
              />
            );
          }
          return (
            <MilestoneHeatmapInner
              milestones={props.milestones}
              totalWeeks={props.totalWeeks}
              width={width}
            />
          );
        }}
      </ParentSize>
    </div>
  );
}

export default ActivityHeatmap;
