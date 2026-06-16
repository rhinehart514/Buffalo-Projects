import { ArrowUpRight } from "lucide-react";

import type { PublicBuilder, PublicProject } from "./publicTypes";

import { Badge, Card, CardMeta } from "@/components/ui-next";
import {
  deriveBuilderContext,
  matchTargets,
  type TargetMatch,
  type TargetTemporal,
} from "@/lib/targets";

interface Props {
  builder: PublicBuilder;
  projects: PublicProject[];
  /** Request-time clock, threaded so temporal buckets aren't stale. */
  now: Date;
}

// Opportunity is the demoted, forward-looking tail — never the focal point of
// the record. Keep it to a tight few so the showcase above stays the page.
const MAX_ITEMS = 3;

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

/** Dated/upcoming supply ahead of always-open rolling, so order has a reason. */
const TEMPORAL_URGENCY: Record<TargetTemporal, number> = {
  upcoming: 0,
  rolling: 1,
  unknown: 2,
  past: 3,
};

/**
 * Tier 0: no fit signal yet. Keep only live targets, ordered by temporal
 * urgency (dated/upcoming before always-open rolling) — the only honest
 * ordering when there's nothing about the builder to match on.
 */
function selectByUrgency(matches: TargetMatch[]): TargetMatch[] {
  const live = matches.filter(
    (m) => m.target.temporal === "upcoming" || m.target.temporal === "rolling",
  );
  const sorted = [...live].sort(
    (a, b) =>
      TEMPORAL_URGENCY[a.target.temporal] - TEMPORAL_URGENCY[b.target.temporal],
  );
  return sorted.slice(0, MAX_ITEMS);
}

/** The target's stage, said plainly for an eligibility line. */
function stageLabel(stage: TargetMatch["target"]["stage"]): string {
  if (stage === "student") {
    return "Open to students";
  }
  if (stage === "early-founder") {
    return "Early-stage founders";
  }
  return "Open to any stage";
}

/** Always-open vs has-a-date, said plainly for an eligibility line. */
function cadenceLabel(target: TargetMatch["target"]): string {
  if (target.temporal === "rolling") {
    return "rolling";
  }
  return target.when;
}

function KindTag({ kind }: { kind: TargetMatch["target"]["kind"] }) {
  return (
    <span className="inline-flex shrink-0 items-center rounded-badge border border-border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-foreground-tertiary">
      {kind === "event" ? "Event" : "Opportunity"}
    </span>
  );
}

function SourceLink({ url }: { url: string }) {
  if (!url) {
    return null;
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex h-7 shrink-0 items-center gap-1 rounded-button border border-border px-2.5 text-xs font-medium text-foreground-secondary transition-colors hover:border-border-hover hover:text-foreground"
    >
      Source <ArrowUpRight className="h-3.5 w-3.5" />
    </a>
  );
}

function TargetHeader({ target }: { target: TargetMatch["target"] }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h3 className="truncate text-[15px] font-semibold text-foreground">
            {target.name}
          </h3>
          <KindTag kind={target.kind} />
        </div>
        <p className="mt-1 truncate text-[12.5px] leading-snug text-foreground-tertiary">
          {target.when}
          {target.host ? <span className="px-1.5">·</span> : null}
          {target.host}
        </p>
      </div>
      <SourceLink url={target.sourceUrl} />
    </div>
  );
}

/**
 * The record's forward-looking lane: Buffalo opportunities (events + grants +
 * programs) matched against the builder's published work. It reads ONLY from
 * the public target corpus matched against the builder's record; it never
 * exposes anything private about the builder. Each row quotes the TARGET's own
 * stated bar — we never grade the builder's work. Renders nothing when the
 * record is empty or when there's no live, actionable match (no filler).
 *
 * EMPTY RECORD GUARD: this lane is routing OUTPUT, not the builder's work. On a
 * page with no published projects it must never become the focal point — a sent
 * link would read as a generic Buffalo events directory under the builder's
 * name. So when there's nothing published, we render nothing here and let the
 * owner's "publish a project" prompt own the page.
 *
 * Confidence ladder (once there IS published work):
 *   - TIER 0 (no fit signal — published work but no derivable skills): this is
 *     a PUBLIC page seen by a viewer, so we never promise a tailored match and
 *     never stamp a blanket "You qualify". We show honest eligibility only
 *     (stage + cadence), ordered by temporal urgency.
 *   - TIER 1+ (real fit signal): we lead with the CONCRETE tag overlap as chips
 *     and back it with the target's verbatim bar (or its gap), never a stamp.
 */
export function BuildingToward({ builder, projects, now }: Props) {
  // Opportunity is an earned lens, never the focal. A thin record (no work, or a
  // single tag-less Tier-0 project) must never render a full "matched" band that
  // out-masses the builder's own work — a sent link would read as a generic
  // Buffalo events directory under their name. Suppress until the record carries
  // enough substance to route from: real derivable fit signal, OR more than one
  // published project.
  if (projects.length === 0) {
    return null;
  }

  const ctx = deriveBuilderContext(builder, projects);
  const matches = matchTargets(ctx, { now });

  // Real fit signal = derivable tags the matcher can route on.
  const hasFitSignal = (ctx.tags ?? []).length > 0;

  // The substance bar: a single tag-less project is not enough mass to lead with
  // other people's events. Require either real fit signal or a record with
  // multiple published projects.
  const hasSubstance = hasFitSignal || projects.length > 1;
  if (!hasSubstance) {
    return null;
  }

  if (!hasFitSignal) {
    return <Tier0List matches={matches} />;
  }
  return <Tier1List matches={matches} />;
}

/**
 * TIER 0 — no fit signal. Honest eligibility only. No "Why it fits", no blanket
 * "You qualify", no owner-only "add a project" hook (this is a viewer's page).
 */
function Tier0List({ matches }: { matches: TargetMatch[] }) {
  const items = selectByUrgency(matches);
  if (items.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Open in Buffalo</p>
          <h2 className="mt-1.5 text-[17px] font-semibold text-foreground">
            Opportunities you&apos;re eligible for
          </h2>
        </div>
        <Badge variant="secondary" appearance="light" size="lg">
          {items.length} open
        </Badge>
      </div>

      <div className="grid gap-3">
        {items.map(({ target }) => (
          <Card
            key={`${target.kind}-${target.id}`}
            variant="panel"
            padding="md"
            radius="xl"
          >
            <TargetHeader target={target} />
            <div className="mt-3 text-[12px]">
              <CardMeta className="block text-[10px] text-foreground-tertiary">
                Eligibility
              </CardMeta>
              <p className="text-foreground-secondary">
                {stageLabel(target.stage)}
                <span className="px-1.5 text-foreground-tertiary">·</span>
                {cadenceLabel(target)}
              </p>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

/**
 * TIER 1+ — real fit signal. Lead each card with the concrete tag overlap as
 * chips ("Matches your work"), and quote the target's own bar — replacing the
 * blanket "You qualify" stamp with the honest specifics.
 */
function Tier1List({ matches }: { matches: TargetMatch[] }) {
  const items = selectTrajectory(matches);
  if (items.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Matched to your work</p>
          <h2 className="mt-1.5 text-[17px] font-semibold text-foreground">
            Buffalo opportunities that fit what you ship
          </h2>
        </div>
        <Badge variant="secondary" appearance="light" size="lg">
          {items.length} open
        </Badge>
      </div>

      <div className="grid gap-3">
        {items.map(({ target, matchedTags, qualifies, gap }) => (
          <Card
            key={`${target.kind}-${target.id}`}
            variant="panel"
            padding="md"
            radius="xl"
          >
            <TargetHeader target={target} />

            <div className="mt-3 grid gap-2 text-[12px] sm:grid-cols-2">
              {matchedTags.length > 0 ? (
                <div className="min-w-0">
                  <CardMeta className="block text-[10px] text-foreground-tertiary">
                    Matches your work
                  </CardMeta>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {matchedTags.slice(0, 4).map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center rounded-badge border border-border bg-muted px-1.5 py-0.5 text-[11px] font-medium text-foreground-secondary"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
              <div className="min-w-0">
                <CardMeta className="block text-[10px] text-foreground-tertiary">
                  Their bar
                </CardMeta>
                {qualifies ? (
                  // Evidence, not a stamp: the stage you fit, said plainly.
                  <p className="text-foreground-secondary">
                    {stageLabel(target.stage)}
                  </p>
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
        ))}
      </div>
    </div>
  );
}
