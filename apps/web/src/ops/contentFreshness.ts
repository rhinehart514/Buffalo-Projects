/**
 * How old each kind of public write-up may get before the daily refresh
 * reports it. Search engines and readers both trust a page less once its
 * dates stop moving, and nothing else notices a monthly edition that was
 * never frozen or a guide nobody re-read.
 */
import { DAY_MS } from "@/time/duration";

export const FRESHNESS_RULES = {
  /** The month just ended needs its jobs edition by this day of the month. */
  jobsEditionDueDay: 3,
  /** The Tech Hiring Pulse waits for a snapshot after month end. */
  techPulseDueDay: 7,
  /** Days since a person last re-read a guide's text and sources. */
  guideTextMaxDays: 45,
  /** Days since the weekly job accuracy check the About page promises. */
  accuracyCheckMaxDays: 9,
  /** Days since the jobs or events snapshot was generated. */
  snapshotMaxDays: 3,
} as const;

interface FreshnessInputs {
  /** Editions present, as YYYY-MM. */
  readonly jobsEditions: readonly string[];
  readonly techPulseEditions: readonly string[];
  /** YYYY-MM-DD of the last job accuracy check; null before the first. */
  readonly accuracyCheckedOn: string | null;
  /** Guide path -> YYYY-MM-DD of the last text review. */
  readonly guideReviews: Readonly<Record<string, string>>;
  /** Snapshot name -> ISO generatedAt, or null when unreadable. */
  readonly snapshots: Readonly<Record<string, string | null>>;
}

interface FreshnessIssue {
  readonly item: string;
  readonly problem: string;
}

function monthKey(year: number, monthIndex: number): string {
  const date = new Date(Date.UTC(year, monthIndex, 1));
  return date.toISOString().slice(0, 7);
}

/**
 * The newest edition that should exist on `now`: last month once its due
 * day has passed, otherwise the month before.
 */
export function expectedEdition(now: Date, dueDay: number): string {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  return now.getUTCDate() > dueDay
    ? monthKey(year, month - 1)
    : monthKey(year, month - 2);
}

function daysSince(iso: string, now: Date): number {
  return Math.floor((now.getTime() - new Date(iso).getTime()) / DAY_MS);
}

function editionIssue(
  item: string,
  editions: readonly string[],
  expected: string,
): FreshnessIssue | null {
  let newest: string | undefined;
  for (const entry of editions) {
    if (newest === undefined || entry > newest) {
      newest = entry;
    }
  }
  if (newest && newest >= expected) {
    return null;
  }
  return {
    item,
    problem: `newest edition is ${newest ?? "none"}; ${expected} is due`,
  };
}

export function checkFreshness(
  inputs: FreshnessInputs,
  now: Date,
  rules: typeof FRESHNESS_RULES = FRESHNESS_RULES,
): FreshnessIssue[] {
  const issues: (FreshnessIssue | null)[] = [
    editionIssue(
      "Buffalo jobs monthly edition",
      inputs.jobsEditions,
      expectedEdition(now, rules.jobsEditionDueDay),
    ),
    editionIssue(
      "WNY tech hiring",
      inputs.techPulseEditions,
      expectedEdition(now, rules.techPulseDueDay),
    ),
  ];
  const checkAge = inputs.accuracyCheckedOn
    ? daysSince(`${inputs.accuracyCheckedOn}T00:00:00Z`, now)
    : null;
  if (checkAge === null || checkAge > rules.accuracyCheckMaxDays) {
    issues.push({
      item: "Weekly job accuracy check",
      problem: `last ran ${inputs.accuracyCheckedOn ?? "never"} (limit ${rules.accuracyCheckMaxDays} days)`,
    });
  }
  for (const [path, reviewedAt] of Object.entries(inputs.guideReviews)) {
    const age = daysSince(`${reviewedAt}T00:00:00Z`, now);
    if (age > rules.guideTextMaxDays) {
      issues.push({
        item: path,
        problem: `text last reviewed ${reviewedAt} (${age} days; limit ${rules.guideTextMaxDays})`,
      });
    }
  }
  for (const [name, generatedAt] of Object.entries(inputs.snapshots)) {
    if (!generatedAt || Number.isNaN(new Date(generatedAt).getTime())) {
      issues.push({ item: name, problem: "generatedAt is missing" });
      continue;
    }
    const age = daysSince(generatedAt, now);
    if (age > rules.snapshotMaxDays) {
      issues.push({
        item: name,
        problem: `generated ${generatedAt.slice(0, 10)} (${age} days; limit ${rules.snapshotMaxDays})`,
      });
    }
  }
  return issues.filter((issue): issue is FreshnessIssue => issue !== null);
}
