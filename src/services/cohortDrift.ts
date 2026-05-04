// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Canonical cohort “drift” level for organizers — single source of truth
// Used by roster, drift panel API, cron, operator nudges, weekly digest.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type DriftLevel = "green" | "yellow" | "red";

export interface DriftSignal {
  type: string;
  value: number | boolean | string;
  threshold?: number;
  triggered: boolean;
}

/** Keep milestone fetch limits aligned across routes and operator context. */
export const COHORT_DRIFT_MILESTONE_QUERY_LIMIT = 10;

export interface ComputeBuilderDriftInput {
  /** Wall-clock millis (inject for tests). */
  nowMs: number;
  lastActiveAt: Date | null;
  publishedMilestoneThisWeek: boolean;
  publishedMilestoneLast2Weeks: boolean;
  hasEvidenceSources: boolean;
  cohortStartDate: Date;
}

export function parseFirestoreDate(field: unknown): Date | null {
  if (field instanceof Date) {
    return field;
  }
  if (field && typeof (field as { toDate?: () => Date }).toDate === "function") {
    return (field as { toDate: () => Date }).toDate();
  }
  return null;
}

/** Missing cohort start → treat as day-zero cohort (no evidence-connection penalty). */
export function cohortStartDateOrNow(field: unknown): Date {
  return parseFirestoreDate(field) ?? new Date();
}

function baseDriftLevel(
  lastActiveAt: Date | null,
  publishedMilestoneThisWeek: boolean,
  publishedMilestoneLast2Weeks: boolean,
  nowMs: number,
): DriftLevel {
  if (!lastActiveAt) {
    return "red";
  }

  const daysSinceActive = Math.floor(
    (nowMs - lastActiveAt.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (daysSinceActive >= 8 || !publishedMilestoneLast2Weeks) {
    return "red";
  }

  if (daysSinceActive >= 4 || !publishedMilestoneThisWeek) {
    return "yellow";
  }

  return "green";
}

/**
 * Full drift level plus explanatory signals (organizer drift panel).
 * After cohort day 2, builders without connected evidence cannot stay “green”.
 */
export function computeBuilderDriftWithSignals(
  input: ComputeBuilderDriftInput,
): { level: DriftLevel; signals: DriftSignal[] } {
  const {
    nowMs,
    lastActiveAt,
    publishedMilestoneThisWeek,
    publishedMilestoneLast2Weeks,
    hasEvidenceSources,
    cohortStartDate,
  } = input;

  const signals: DriftSignal[] = [];

  const daysSinceActive = lastActiveAt
    ? Math.floor((nowMs - lastActiveAt.getTime()) / (1000 * 60 * 60 * 24))
    : null;

  const daysSinceCohortStart = Math.floor(
    (nowMs - cohortStartDate.getTime()) / (1000 * 60 * 60 * 24),
  );

  signals.push({
    type: "days_since_active",
    value: daysSinceActive ?? "never",
    threshold: 7,
    triggered: daysSinceActive === null || daysSinceActive >= 8,
  });

  signals.push({
    type: "milestone_this_week",
    value: publishedMilestoneThisWeek,
    triggered: !publishedMilestoneThisWeek,
  });

  signals.push({
    type: "milestone_last_2_weeks",
    value: publishedMilestoneLast2Weeks,
    triggered: !publishedMilestoneLast2Weeks,
  });

  if (daysSinceCohortStart >= 2) {
    signals.push({
      type: "evidence_sources_connected",
      value: hasEvidenceSources,
      triggered: !hasEvidenceSources,
    });
  }

  let level = baseDriftLevel(
    lastActiveAt,
    publishedMilestoneThisWeek,
    publishedMilestoneLast2Weeks,
    nowMs,
  );

  if (
    daysSinceCohortStart >= 2 &&
    !hasEvidenceSources &&
    level === "green"
  ) {
    level = "yellow";
  }

  return { level, signals };
}

export function computeBuilderDriftLevel(
  input: ComputeBuilderDriftInput,
): DriftLevel {
  return computeBuilderDriftWithSignals(input).level;
}
