/**
 * RecordHero — the authenticated hub's record-as-object header.
 *
 * Leads `/app` with the builder's record as ONE object: identity (who) + an
 * at-a-glance counter strip (how much), above the projects. This is the
 * "graduate empty → alive" header DESIGN.md §/app calls for — even a
 * one-project record fills the frame with substance and a clear identity
 * instead of a lone band floating over dead space.
 *
 * Presentational only: the caller owns the data, the actions, and the
 * VT_RECORD continuity `style` that morphs this into the public identity frame
 * across the read/tend boundary. No clock read, no fetch.
 */

import { type CSSProperties, type ReactNode } from "react";

import { MetricTile } from "./Surface";

import { cn } from "@/lib/utils";

export interface RecordHeroStat {
  value: string | number;
  label: string;
}

interface RecordHeroProps {
  /** The builder's display name. */
  name: string;
  /** Track label (e.g. "builder"); quiet identity meta beside the name. */
  track?: string;
  /** Place anchor (e.g. "Buffalo"); rendered beside the track. */
  location?: string;
  /** One-line self-description, if set. */
  oneLiner?: string;
  /** Avatar image URL; falls back to a monogram of `name`. */
  avatarUrl?: string;
  /** At-a-glance counters (projects, updates, last shipped). */
  stats?: RecordHeroStat[];
  /** Header actions (Settings, public page). */
  actions?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

function monogram(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "?";
  }
  if (parts.length === 1) {
    return parts[0]!.slice(0, 1).toUpperCase();
  }
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

export function RecordHero({
  name,
  track,
  location,
  oneLiner,
  avatarUrl,
  stats,
  actions,
  className,
  style,
}: RecordHeroProps) {
  const meta = [track, location].filter(Boolean).join(" · ");

  return (
    <div className={cn("flex flex-col gap-5", className)} style={style}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <p className="eyebrow-strong">Buffalo Projects</p>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>

      <div className="flex items-start gap-4">
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt=""
            className="size-12 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span
            aria-hidden
            className="flex size-12 shrink-0 items-center justify-center rounded-full bg-muted text-[15px] font-semibold text-foreground-secondary"
          >
            {monogram(name)}
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-[30px] font-semibold leading-[1.08] tracking-normal text-foreground sm:text-[34px]">
            Your record
          </h1>
          <p className="mt-1 text-[14px] text-foreground-secondary">
            <span className="font-medium text-foreground">{name}</span>
            {meta ? <span> · {meta}</span> : null}
          </p>
          {oneLiner ? (
            <p className="mt-1 max-w-[560px] text-[13px] leading-6 text-foreground-secondary [text-wrap:pretty]">
              {oneLiner}
            </p>
          ) : null}
        </div>
      </div>

      {stats && stats.length > 0 ? (
        <div className="grid grid-cols-3 gap-3 sm:max-w-[480px]">
          {stats.map((stat) => (
            <MetricTile
              key={stat.label}
              value={stat.value}
              label={stat.label}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
