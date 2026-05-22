"use client";

import { ParentSize } from "@visx/responsive";
import { useTooltip, TooltipWithBounds } from "@visx/tooltip";
import { useState, useMemo } from "react";

interface CommitHeatmapProps {
  commitActivity: number[];
}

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
      return `hsl(var(--foreground) / ${hovered ? "0.28" : "0.18"})`;
    }
    if (count <= 9) {
      return `hsl(var(--foreground) / ${hovered ? "0.48" : "0.38"})`;
    }
    return `hsl(var(--foreground) / ${hovered ? "0.78" : "0.64"})`;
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
      <div className="flex" style={{ gap: `${gap}px`, width: gridWidth }}>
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
          {tooltipData.commits} commit{tooltipData.commits !== 1 ? "s" : ""} ·{" "}
          {tooltipData.weekLabel}
        </TooltipWithBounds>
      )}
    </div>
  );
}

export function CommitHeatmap({ commitActivity }: CommitHeatmapProps) {
  return (
    <div className="w-full">
      <ParentSize>
        {({ width }: { width: number }) => {
          if (width <= 0) {
            return null;
          }
          return (
            <CommitHeatmapInner commitActivity={commitActivity} width={width} />
          );
        }}
      </ParentSize>
    </div>
  );
}
