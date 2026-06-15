/**
 * ProvenanceReadiness — how much of a record is BACKED by evidence.
 *
 * This is explicitly NOT a "profile completion %" of filled fields, and it is
 * NOT a quality score of the work. It is warm recognition of provenance: how
 * many work entries are sourced (a source link, commit, CLI, or agent), dated,
 * and witnessed (a vouch).
 *
 * Doctrine: a builder's work is never put behind a meter that fills. So this
 * renders a plain recognition line plus a quiet sourced / dated / witnessed
 * count — no progress bar, no percentage shown to the builder. Blue is
 * rationed: it appears only as a small "fully backed" mark when every entry is
 * sourced (a real, earned state), never as a partial fill. Per the no-filler
 * rule, an empty record renders nothing.
 */

import { Check } from "lucide-react";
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

  // "Fully backed" is a real, earned state — every entry carries a source. It
  // earns the one rationed blue mark. Anything short of that is simply the
  // honest count, neutral ink, never framed as incomplete or alarming.
  const fullyBacked = sourced === total;

  return (
    <div
      data-slot="provenance-readiness"
      className={cn("flex min-w-0 flex-col gap-2", className)}
      {...props}
    >
      <p className="flex flex-wrap items-center gap-x-1.5 text-[13px] leading-5 text-foreground-secondary">
        {fullyBacked && (
          <Check aria-hidden className="size-3.5 shrink-0 text-success" />
        )}
        <span>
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
        </span>
      </p>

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
