import { ArrowUpRight } from "lucide-react";

import type { PublicBuilder, PublicProject } from "./publicTypes";

import { Badge, Card, CardMeta } from "@/components/ui-next";
import {
  deriveBuilderContext,
  matchTargets,
  type TargetMatch,
} from "@/lib/targets";

interface Props {
  builder: PublicBuilder;
  projects: PublicProject[];
  /** Request-time clock, threaded so temporal buckets aren't stale. */
  now: Date;
}

const MAX_ITEMS = 5;

/** Keep only live targets the builder can still act on, qualifiers first. */
function selectTrajectory(matches: TargetMatch[]): TargetMatch[] {
  const live = matches.filter(
    (m) => m.target.temporal === "upcoming" || m.target.temporal === "rolling",
  );
  const sorted = [...live].sort((a, b) => {
    // Qualifiers ahead of gaps; the matcher's score order is otherwise kept.
    if (a.qualifies !== b.qualifies) {
      return a.qualifies ? -1 : 1;
    }
    return 0;
  });
  return sorted.slice(0, MAX_ITEMS);
}

/**
 * "Building toward" — the public, forward-looking lane of the record. It reads
 * ONLY from the public target corpus (events + opportunities) matched against
 * the builder's record; it never exposes anything private about the builder.
 * Each row quotes the TARGET's own stated bar — we never grade the builder's
 * work. Renders nothing when there's no live, actionable match (no filler).
 */
export function BuildingToward({ builder, projects, now }: Props) {
  const ctx = deriveBuilderContext(builder, projects);
  const matches = matchTargets(ctx, { now });
  const items = selectTrajectory(matches);

  if (items.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Building toward</p>
          <h2 className="mt-2 text-[22px] font-semibold text-foreground">
            Where this record can go next.
          </h2>
        </div>
        <Badge variant="secondary" appearance="light" size="lg">
          {items.length} open
        </Badge>
      </div>

      <div className="grid gap-3">
        {items.map(({ target, reasons, qualifies, gap }) => {
          const reason = reasons[0];
          return (
            <Card
              key={`${target.kind}-${target.id}`}
              variant="panel"
              padding="md"
              radius="xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate text-[15px] font-semibold text-foreground">
                      {target.name}
                    </h3>
                    <span className="inline-flex shrink-0 items-center rounded-badge border border-border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-foreground-tertiary">
                      {target.kind === "event" ? "Event" : "Opportunity"}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-[12.5px] leading-snug text-foreground-tertiary">
                    {target.when}
                    {target.host ? <span className="px-1.5">·</span> : null}
                    {target.host}
                  </p>
                </div>
                {target.sourceUrl ? (
                  <a
                    href={target.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-7 shrink-0 items-center gap-1 rounded-button border border-border px-2.5 text-xs font-medium text-foreground-secondary transition-colors hover:border-border-hover hover:text-foreground"
                  >
                    Source <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                ) : null}
              </div>

              <div className="mt-3 grid gap-2 text-[12px] sm:grid-cols-2">
                {reason ? (
                  <div className="min-w-0">
                    <CardMeta className="block text-[10px] text-foreground-tertiary">
                      Why it fits
                    </CardMeta>
                    <p className="text-foreground-secondary">{reason}</p>
                  </div>
                ) : null}
                <div className="min-w-0">
                  <CardMeta className="block text-[10px] text-foreground-tertiary">
                    Their bar
                  </CardMeta>
                  {qualifies ? (
                    <p className="font-medium text-success">You qualify</p>
                  ) : (
                    <p className="text-foreground-secondary">
                      {/* `gap` quotes the TARGET's stated eligibility, never a
                          judgment of the builder's work. */}
                      {gap ? `Their bar ${gap}` : "Check their bar"}
                    </p>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
