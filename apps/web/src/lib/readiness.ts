// Routing readiness — the "the product notices you" unlock for Phase 3 Route.
//
// Decides whether the opportunity-routing surface should open for a builder,
// from REAL record signal — never a count shown to the user, never a progress
// meter/percentage/streak. The output is a boolean plus ONE warm,
// plain-English sentence ("your record's deep enough now — routing's open"),
// per the Hard Rule: maturity is recognition, not a bar.
//
// What "ready" means (both must hold — this is honesty, not gamification):
//   1. MATCHABLE SIGNAL. The matcher reasons over tags/stage/domain. With no
//      skill/domain tags at all, every "match" is noise — so routing stays
//      closed until the record carries something to match on (a project's
//      primarySkills, or the builder's own tags). A stage alone is not enough.
//   2. PROVEN LIVENESS. Routing opens once the record proves it's *live* — a
//      few days of real use and updates — not on a single one-shot dump. We
//      read this from activity landing across MORE THAN ONE distinct calendar
//      day. An all-in-one-sitting paste reads as not-yet-live (honest: it may
//      become live tomorrow), and the beta label sets expectations for the
//      rest.
//
// Timing rule (mirrors targets.ts): this module NEVER reads the wall clock at
// load. Every temporal comparison takes a `now: Date` the CALLER supplies.
//
// Deliberately NOT here: any numeric threshold the UI would render as "3 of
// 5", any "% to unlock", any ranking of the builder's work. The thresholds
// below are internal gates, never surfaced.

import type { Match } from "@/lib/targets";
import type { Builder, Project, WorkEntry } from "@/types/domain";

/**
 * The minimum number of DISTINCT calendar days that must carry real activity
 * before the record reads as "live" rather than a one-shot dump. Two days is
 * the smallest signal that proves the record was tended after it was created
 * — "a few days of real use" without demanding a long wait. Internal only:
 * this number is never shown, never rendered as a meter.
 */
const MIN_ACTIVE_DAYS = 2;

export interface RoutingReadiness {
  /** Whether the opportunity-routing surface should be open for this builder. */
  unlocked: boolean;
  /**
   * One warm, plain-English sentence. When unlocked it is recognition ("your
   * record's deep enough now — routing's open"); when locked it is an honest,
   * wholesome nudge toward what makes the record live — never an apology,
   * never "you're N% there".
   */
  reason: string;
}

/** A builder + projects carry the matcher's domain/stage signal. */
interface ReadinessInput {
  builder: Pick<Builder, "track" | "gradYear"> & { tags?: string[] };
  projects: Pick<Project, "primarySkills">[];
  /** Real activity used to read liveness (created/occurred timestamps). */
  workEntries: Pick<WorkEntry, "occurredAt" | "createdAt">[];
}

function hasMatchableSignal(input: ReadinessInput): boolean {
  const builderTags = (input.builder.tags ?? []).filter(
    (t) => typeof t === "string" && t.trim().length > 0,
  );
  if (builderTags.length > 0) {
    return true;
  }
  return input.projects.some(
    (p) =>
      Array.isArray(p.primarySkills) &&
      p.primarySkills.some((s) => typeof s === "string" && s.trim().length > 0),
  );
}

/**
 * Count the distinct calendar days (UTC) that carry real activity, capped at
 * the threshold so we never compute or expose a "progress" number — the only
 * question we answer is "has the record been live across enough days yet?".
 */
function countActiveDays(
  workEntries: ReadinessInput["workEntries"],
  now: Date,
): number {
  const nowMs = now.getTime();
  const days = new Set<string>();
  for (const entry of workEntries) {
    const when = entry.occurredAt ?? entry.createdAt;
    if (!when) {
      continue;
    }
    const date = when instanceof Date ? when : new Date(when);
    const ms = date.getTime();
    // Ignore unparseable or future-dated stamps — they can't prove past
    // liveness and could otherwise spoof the gate.
    if (Number.isNaN(ms) || ms > nowMs) {
      continue;
    }
    days.add(
      `${date.getUTCFullYear()}-${date.getUTCMonth()}-${date.getUTCDate()}`,
    );
    if (days.size >= MIN_ACTIVE_DAYS) {
      // We only need to know we've crossed the bar; stop counting so we never
      // hold a number that reads as a score.
      break;
    }
  }
  return days.size;
}

/**
 * Derive routing readiness from a builder's real record. Pure: no clock read
 * at module load, no network, no side effects. Both gates must clear; the
 * `reason` is always warm and honest, scaled to which gate is still open.
 */
export function deriveRoutingReadiness(
  input: ReadinessInput,
  now: Date = new Date(),
): RoutingReadiness {
  const signal = hasMatchableSignal(input);
  const activeDays = countActiveDays(input.workEntries, now);
  const live = activeDays >= MIN_ACTIVE_DAYS;

  if (signal && live) {
    return {
      unlocked: true,
      reason: "Your record's deep enough now — routing's open.",
    };
  }

  // Locked: a single honest next step, never a meter or an apology. When the
  // record has no domain signal yet, that's the thing to grow first (the
  // matcher can't fit a record it can't read); otherwise it just needs to
  // prove it's live by being tended over a few days.
  if (!signal) {
    return {
      unlocked: false,
      reason:
        "Keep shipping — once your record shows what you work in, it'll start routing you to Buffalo opportunities.",
    };
  }

  return {
    unlocked: false,
    reason:
      "Keep shipping — routing opens once your record's been live for a few days.",
  };
}

// ── Match qualification (the scarcity gate) ─────────────────────────────────
//
// Route shows ONLY qualifying matches (scarcity is the trust contract — never
// a wall of weak fits). The matcher hands back a `Match` whose `fit.unmet`
// lists the TARGET's own stated criteria the record doesn't clear (a closed
// round, a stage mismatch, a domain miss) — never a judgment of the work. A
// match qualifies when it clears every such bar AND has a concrete positive
// reason to be here. These helpers are the single home for "should this match
// surface", shared by the ambient line and the destination.

/**
 * A match qualifies when nothing the TARGET requires is unmet and there is at
 * least one real positive reason it fits. An empty `unmet` with no positive
 * reasons is a non-match (no overlap at all), so we require a reason too.
 */
export function matchQualifies(match: Match): boolean {
  const hasUnmet = match.fit.unmet.some((u) => u.trim().length > 0);
  const hasReason = match.fit.reasons.some((r) => r.trim().length > 0);
  return !hasUnmet && hasReason;
}

/**
 * A STRONG match is a qualifying match the record clears cleanly — it meets
 * stated criteria, not just "nothing disqualifies it". This is the bar for the
 * ambient "found a fit" line in the workspace (push the best; the rest live in
 * the destination). Higher bar than `matchQualifies` on purpose: the ambient
 * surface must be rare and right.
 */
export function matchIsStrong(match: Match): boolean {
  if (!matchQualifies(match)) {
    return false;
  }
  return match.fit.met.some((m) => m.trim().length > 0);
}

/** Keep only the matches that clear the scarcity gate, order preserved. */
export function qualifyingMatches(matches: Match[]): Match[] {
  return matches.filter(matchQualifies);
}
