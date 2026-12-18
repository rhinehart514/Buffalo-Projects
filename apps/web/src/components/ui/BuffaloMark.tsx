/**
 * BuffaloMark - the Buffalo Projects rocket drawn in dots, traced from
 * public/brand/buffalo-projects-rocket.svg (see buffaloMarkDots.ts). On its
 * blue tile it is the face of every agent; the brand in a top bar is the 3D
 * rocket, `BuffaloProjectsMark`.
 * `state` says what an agent is doing: `working` fires the three flames in
 * turn, `waiting` turns the tile amber (it needs a person), `done` adds a dot.
 * Bare (`tile={false}`) it is the rocket alone, in blue dots, beside text.
 */

import { BUFFALO_MARK_DOTS, type BuffaloMarkDot } from "./buffaloMarkDots";

export type BuffaloMarkSize = "sm" | "md" | "lg";
export type BuffaloMarkState = "idle" | "working" | "waiting" | "done";

/** Dots across at each size: sm 20px, md 32px, lg 64px. */
const DOTS_ACROSS = { sm: 12, md: 16, lg: 32 } as const;
/** Room around the rocket inside the tile, in dots. */
const MARGIN = { sm: 1.5, md: 2, lg: 3.5 } as const;

/** A dot's radius from how much of its cell the rocket covers. */
function radius([, , cover]: BuffaloMarkDot): number {
  return 0.47 * Math.sqrt(Math.min(1, cover * 1.15));
}

function Dots({ dots }: { dots: readonly BuffaloMarkDot[] }) {
  return dots.map((dot) => (
    <circle
      key={`${dot[0]}.${dot[1]}`}
      cx={dot[0] + 0.5}
      cy={dot[1] + 0.5}
      r={radius(dot)}
    />
  ));
}

export function BuffaloMark({
  size = "md",
  state = "idle",
  tile = true,
  label,
  className,
}: {
  size?: BuffaloMarkSize;
  state?: BuffaloMarkState;
  tile?: boolean;
  /** Its accessible name when it stands alone; omit it beside its own word. */
  label?: string;
  className?: string;
}) {
  const across = DOTS_ACROSS[size];
  const grid = BUFFALO_MARK_DOTS[across];
  const margin = tile ? MARGIN[size] : 0;
  const view = across + margin * 2;

  return (
    <span
      data-slot="buffalo-mark"
      data-size={size}
      data-state={state}
      data-tile={tile ? "true" : undefined}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <svg viewBox={`${-margin} ${-margin} ${view} ${view}`} focusable="false">
        <g data-part="body">
          <Dots dots={grid.body} />
        </g>
        {grid.flames.map((flame, index) => (
          <g key={index} data-flame={index + 1}>
            <Dots dots={flame} />
          </g>
        ))}
      </svg>
    </span>
  );
}
