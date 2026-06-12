/**
 * ProvenanceReadiness — how much of a record is BACKED by evidence.
 *
 * This is explicitly NOT a "profile completion %" of filled fields. It
 * measures the provenance behind work entries: how many are sourced (a
 * source link, commit, CLI, or agent), dated, and witnessed (a vouch).
 * A record can have every field filled and still be weakly backed — this
 * is the meter that tells that truth.
 *
 * Render: a small honest bar (sourced share of total) plus a one-line
 * label and a tiny sourced / dated / witnessed breakdown. Per the
 * no-filler rule, an empty record renders nothing.
 */

import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

export interface ProvenanceCounts {
  /** Total work entries in the record. */
  total: number;
  /** Entries with a source link, commit, CLI, or agent origin. */
  sourced: number;
  /** Entries with a date anchor. */
  dated: number;
  /** Entries with a vouch from a named witness. */
  witnessed: number;
}

export interface ProvenanceReadinessProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "children"
> {
  counts: ProvenanceCounts;
  /** Hide the sourced / dated / witnessed breakdown row. */
  hideBreakdown?: boolean;
}

function pct(part: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.round((part / total) * 100)));
}

export function ProvenanceReadiness({
  counts,
  hideBreakdown = false,
  className,
  ...props
}: ProvenanceReadinessProps) {
  const total = Math.max(0, Math.floor(counts.total));

  // No-filler rule: an empty record renders nothing.
  if (total === 0) {
    return null;
  }

  const sourced = Math.min(total, Math.max(0, Math.floor(counts.sourced)));
  const dated = Math.min(total, Math.max(0, Math.floor(counts.dated)));
  const witnessed = Math.min(total, Math.max(0, Math.floor(counts.witnessed)));

  const sourcedShare = pct(sourced, total);
  // Backing reads as strong (the active blue signal) only when every entry
  // is sourced. Otherwise the bar stays neutral ink — honest, not alarming.
  const fullyBacked = sourced === total;

  const label =
    witnessed > 0
      ? `${sourced} of ${total} entries are sourced · ${witnessed} witnessed`
      : `${sourced} of ${total} entries are sourced`;

  return (
    <div
      data-slot="provenance-readiness"
      className={cn("flex min-w-0 flex-col gap-2", className)}
      {...props}
    >
      <p className="text-[13px] leading-5 text-foreground-secondary">
        <span className="font-medium text-foreground tabular-nums">
          {sourced} of {total}
        </span>{" "}
        entries are sourced
        {witnessed > 0 && (
          <>
            {" · "}
            <span className="font-medium text-foreground tabular-nums">
              {witnessed}
            </span>{" "}
            witnessed
          </>
        )}
      </p>

      <div
        role="meter"
        aria-label="Share of work entries backed by a source"
        aria-valuenow={sourcedShare}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={label}
        className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-300 ease-out",
            fullyBacked ? "bg-success" : "bg-foreground/60",
          )}
          style={{ width: `${sourcedShare}%` }}
        />
      </div>

      {!hideBreakdown && (
        <dl className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] leading-none text-foreground-tertiary">
          <BreakdownItem label="sourced" value={sourced} total={total} />
          <BreakdownItem label="dated" value={dated} total={total} />
          <BreakdownItem label="witnessed" value={witnessed} total={total} />
        </dl>
      )}
    </div>
  );
}

function BreakdownItem({
  label,
  value,
  total,
}: {
  label: string;
  value: number;
  total: number;
}) {
  return (
    <div className="inline-flex items-baseline gap-1">
      <dt className="sr-only">{label}</dt>
      <dd className="font-medium tabular-nums text-foreground-secondary">
        {value}
        <span className="text-foreground-tertiary">/{total}</span>
      </dd>
      <span aria-hidden>{label}</span>
    </div>
  );
}
