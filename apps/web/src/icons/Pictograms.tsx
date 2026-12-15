import type { CSSProperties } from "react";

/*
 * The chart pictograms (12/14): a hammer for a day worked, a rocket for a day
 * something went live, the agent sparkle, drawn on one 12px grid in Phosphor
 * Fill's geometry (rounded 1px corners, no hairlines) so they hold at 12px
 * beside Phosphor's column heads. The rocket is a pictogram, not the brand
 * rocket. Also the hourglass and the moon the Quiet and When charts draw.
 * Charts (components/patterns/Chart) place them; nothing else draws paths.
 */

export type PictogramName = "hammer" | "rocket" | "spark";

const DRAWN: Record<PictogramName, readonly string[]> = {
  hammer: [
    "M5.6 5.3 1.3 9.6a1.2 1.2 0 0 0 1.7 1.7L7.3 7Z",
    "M4.4 3.1 6.9.6a1.2 1.2 0 0 1 1.7 0l2.8 2.8a1.2 1.2 0 0 1 0 1.7L8.9 7.6a1.2 1.2 0 0 1-1.7 0L4.4 4.8a1.2 1.2 0 0 1 0-1.7Z",
  ],
  rocket: [
    "M6 .5C8.2 2 8.9 4.3 8.7 7.4L8.5 9H3.5L3.3 7.4C3.1 4.3 3.8 2 6 .5Zm0 3a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4Z",
    "M3.2 6.4 1.4 8.4V10.6L3.6 9.6ZM8.8 6.4 10.6 8.4V10.6L8.4 9.6ZM4.9 9.8H7.1L6 11.8Z",
  ],
  spark: [
    "M6 .5C6.4 3.7 8.3 5.6 11.5 6 8.3 6.4 6.4 8.3 6 11.5 5.6 8.3 3.7 6.4.5 6 3.7 5.6 5.6 3.7 6 .5Z",
  ],
};

/** One pictogram placed inside a chart's SVG; the chart's CSS sets its fill. */
export function Pictogram({
  name,
  x,
  y,
  size = 12,
  className,
  style,
}: {
  name: PictogramName;
  x: number;
  y: number;
  size?: number;
  className?: string | undefined;
  style?: CSSProperties | undefined;
}) {
  return (
    <svg
      x={x}
      y={y}
      width={size}
      height={size}
      viewBox="0 0 12 12"
      fillRule="evenodd"
      className={className}
      style={style}
      aria-hidden="true"
    >
      {DRAWN[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/**
 * Phosphor's hourglass-medium silhouette at one 1.5 stroke on its 24-high
 * grid (Phosphor regular's weight at any size), with sand
 * that has run `fallen` of the way (0 full on top, 1 all fallen). The sand's
 * scale eases with CSS, so a change retargets rather than jumps.
 */
export function HourglassGlyph({
  fallen,
  x = 0,
  y = 0,
  height = 24,
  className,
  sandClassName,
}: {
  fallen: number;
  x?: number;
  y?: number;
  height?: number;
  className?: string | undefined;
  sandClassName?: string | undefined;
}) {
  const f = Math.min(1, Math.max(0, fallen));
  return (
    <svg
      x={x}
      y={y}
      width={(height * 20) / 24}
      height={height}
      viewBox="0 0 20 24"
      className={className}
      aria-hidden="true"
    >
      <g fill="none" strokeLinecap="round" strokeWidth={1.5}>
        <path d="M3.5 2H16.5M3.5 22H16.5" />
        <path d="M5 2.5C5 8 9.2 9.8 9.2 12C9.2 14.2 5 16 5 21.5M15 2.5C15 8 10.8 9.8 10.8 12C10.8 14.2 15 16 15 21.5" />
      </g>
      <path
        className={sandClassName}
        d="M6.3 5.2H13.7C13.2 8.2 10.6 10.2 10 11.6C9.4 10.2 6.8 8.2 6.3 5.2Z"
        stroke="none"
        style={{
          transformOrigin: "10px 11.6px",
          transform: `scaleY(${1 - f})`,
        }}
      />
      <path
        className={sandClassName}
        d="M6 20.6H14C13.6 18.2 11.4 16.8 10 16.3C8.6 16.8 6.4 18.2 6 20.6Z"
        stroke="none"
        style={{ transformOrigin: "10px 20.6px", transform: `scaleY(${f})` }}
      />
    </svg>
  );
}

/** A crescent moon about 9px across, centred on (cx, cy). */
export function MoonGlyph({
  cx,
  cy,
  className,
}: {
  cx: number;
  cy: number;
  className?: string | undefined;
}) {
  return (
    <path
      className={className}
      transform={`translate(${cx - 2} ${cy - 4.6})`}
      d="M0 0a4.2 4.2 0 1 0 3.9 5.6a3.4 3.4 0 0 1-3.9-5.6z"
    />
  );
}
