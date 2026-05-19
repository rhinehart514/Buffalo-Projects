"use client";

import { useId } from "react";

import { cn } from "@/lib/utils";

const HEX_STROKE = "hsl(var(--foreground) / 0.06)";
const HEX_HIGHLIGHT_FILL = "hsl(var(--primary) / 0.08)";
const HEX_HIGHLIGHT_STROKE = "hsl(var(--primary) / 0.3)";

interface HexagonPatternProps {
  className?: string;
  /** Coordinates of highlighted hexagons [col, row] */
  hexagons?: [number, number][];
  /** Size of each hexagon in pixels */
  size?: number;
  /** Gap between hexagons */
  gap?: number;
}

export function HexagonPattern({
  className,
  hexagons = [],
  size = 48,
  gap = 6,
}: HexagonPatternProps) {
  const id = useId();
  const patternId = `hex-pattern-${id}`;
  const gradientId = `hex-gradient-${id}`;

  // Hexagon geometry
  const w = size;
  const h = size * (2 / Math.sqrt(3));
  const verticalSpacing = h * 0.75 + gap;
  const horizontalSpacing = w + gap;

  // SVG path for a flat-top hexagon centered at origin
  const hexPath = `
    M ${w * 0.5} 0
    L ${w} ${h * 0.25}
    L ${w} ${h * 0.75}
    L ${w * 0.5} ${h}
    L 0 ${h * 0.75}
    L 0 ${h * 0.25}
    Z
  `;

  return (
    <svg
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 h-full w-full",
        className,
      )}
    >
      <defs>
        {/* Radial fade mask */}
        <radialGradient id={gradientId}>
          <stop offset="0%" stopColor="white" stopOpacity="1" />
          <stop offset="60%" stopColor="white" stopOpacity="0.4" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </radialGradient>

        {/* Hexagon tile pattern */}
        <pattern
          id={patternId}
          width={horizontalSpacing}
          height={verticalSpacing * 2}
          patternUnits="userSpaceOnUse"
          patternTransform="translate(-2, -2)"
        >
          {/* Row 1 */}
          <path d={hexPath} fill="none" stroke={HEX_STROKE} strokeWidth="1" />
          {/* Row 2 (offset) */}
          <path
            d={hexPath}
            fill="none"
            stroke={HEX_STROKE}
            strokeWidth="1"
            transform={`translate(${horizontalSpacing / 2}, ${verticalSpacing})`}
          />
        </pattern>
      </defs>

      {/* Base pattern with radial mask */}
      <rect
        width="100%"
        height="100%"
        fill={`url(#${patternId})`}
        mask={`url(#mask-${id})`}
      />

      {/* Radial mask definition */}
      <mask id={`mask-${id}`}>
        <rect width="100%" height="100%" fill={`url(#${gradientId})`} />
      </mask>

      {/* Highlighted hexagons */}
      {hexagons.map(([col, row], i) => {
        const isOddRow = row % 2 === 1;
        const x =
          col * horizontalSpacing + (isOddRow ? horizontalSpacing / 2 : 0);
        const y = row * verticalSpacing;

        return (
          <g key={i} transform={`translate(${x}, ${y})`}>
            <path
              d={hexPath}
              fill={HEX_HIGHLIGHT_FILL}
              stroke={HEX_HIGHLIGHT_STROKE}
              strokeWidth="1"
              className="animate-pulse"
              style={{
                animationDelay: `${i * 200}ms`,
                animationDuration: "3s",
              }}
            />
          </g>
        );
      })}
    </svg>
  );
}
