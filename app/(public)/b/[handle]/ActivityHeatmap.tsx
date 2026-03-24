"use client";

import { HeatmapRect } from "@visx/heatmap";
import { ParentSize } from "@visx/responsive";
import { scaleLinear } from "@visx/scale";
import { useTooltip, TooltipWithBounds } from "@visx/tooltip";
import { useState, useCallback } from "react";

interface Milestone {
  week: 1 | 2 | 3 | 4 | 5;
  submittedAt: Date;
}

export interface ActivityHeatmapProps {
  milestones: Milestone[];
  totalWeeks?: number;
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

function HeatmapInner({
  milestones,
  totalWeeks = 5,
  width,
}: ActivityHeatmapProps & { width: number }) {
  const {
    tooltipOpen,
    tooltipLeft,
    tooltipTop,
    tooltipData,
    showTooltip,
    hideTooltip,
  } = useTooltip<{ week: number; date: Date | null }>();

  const [hoveredWeek, setHoveredWeek] = useState<number | null>(null);

  // Build a map of week -> milestone
  const milestoneByWeek = new Map<number, Milestone>();
  for (const m of milestones) {
    milestoneByWeek.set(m.week, m);
  }

  // Layout constants
  const gap = 4;
  const cellHeight = 40;

  // Calculate cell width based on available space
  const cellWidth = Math.min(60, (width - gap * (totalWeeks - 1)) / totalWeeks);
  const gridWidth = cellWidth * totalWeeks + gap * (totalWeeks - 1);

  // Build heatmap data: 1 row x totalWeeks columns
  const binData: BinData[] = [
    {
      bin: 0,
      bins: Array.from({ length: totalWeeks }, (_, i) => {
        const week = i + 1;
        const m = milestoneByWeek.get(week);
        return {
          bin: i,
          count: m ? 1 : 0,
          date: m ? m.submittedAt : null,
        };
      }),
    },
  ];

  // xScale and yScale take column/row indices (numbers), not data objects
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

      {/* Week labels */}
      <div
        className="flex"
        style={{
          width: gridWidth,
          gap: `${gap}px`,
          marginTop: "4px",
        }}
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

      {/* Ghost state text */}
      {milestones.length === 0 && (
        <p className="text-xs text-muted-foreground mt-2">
          Your first milestone lights this up
        </p>
      )}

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
          {tooltipData.date
            ? `Week ${tooltipData.week} · Submitted ${tooltipData.date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
            : `Week ${tooltipData.week} · Not yet`}
        </TooltipWithBounds>
      )}
    </div>
  );
}

export function ActivityHeatmap(props: ActivityHeatmapProps) {
  return (
    <div className="w-full">
      <ParentSize>
        {({ width }: { width: number }) =>
          width > 0 ? <HeatmapInner {...props} width={width} /> : null
        }
      </ParentSize>
    </div>
  );
}

export default ActivityHeatmap;
