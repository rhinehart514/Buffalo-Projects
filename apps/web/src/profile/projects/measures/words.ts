import type { EventKind, SourceKind } from "@buffalo/schema";

import { kindMark } from "@/profile/marks";
import type { Evidence } from "@/projectRecord/glance";
import type { ProjectReadings } from "@/projectRecord/readings";

// The plain words every chart speaks: dates, hours, pace, and each measure's
// formula as a person would say it. No "commits", "deploys" or "lines".

const DAY_MS = 86_400_000;

const short = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const withWeekday = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function dayOf(from: string, index: number): number {
  return Date.parse(`${from}T12:00:00Z`) + index * DAY_MS;
}

/** "Mon, Nov 17" for day `index` of the window that starts `from`. */
export function dayWord(from: string, index: number): string {
  return withWeekday.format(dayOf(from, index));
}

/** "Week of Nov 17" for week `week` of the window. */
export function weekWord(from: string, week: number): string {
  return `Week of ${short.format(dayOf(from, week * 7))}`;
}

/** "Nov 17" for day `index`. */
export function dateWord(from: string, index: number): string {
  return short.format(dayOf(from, index));
}

/** 0 → "12am", 13 → "1pm". */
export function hourWord(hour: number): string {
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}${hour < 12 ? "am" : "pm"}`;
}

export const WEEKDAYS = [
  "Mondays",
  "Tuesdays",
  "Wednesdays",
  "Thursdays",
  "Fridays",
  "Saturdays",
  "Sundays",
] as const;

/** How this week's pace reads: faster, slower, about usual, or too early. */
export function paceWord(pace: number | null): string {
  if (pace === null) {
    return "too early to tell";
  }
  if (pace >= 1.1) {
    return "faster than usual";
  }
  if (pace <= 0.9) {
    return "slower than usual";
  }
  return "about usual";
}

export function times(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function percent(share: number | null): string {
  return share === null ? "–" : `${Math.round(share * 100)}%`;
}

/** The middle of the weeks that had a session: a typical sitting. */
export function typicalMinutes(
  minutes: readonly (number | null)[],
): number | null {
  const known = minutes
    .filter((m): m is number => m !== null)
    .sort((a, b) => a - b);
  return known[Math.floor(known.length / 2)] ?? null;
}

/**
 * Each measure: its name, and how it is worked out in one line under its
 * chart. The chart's chip carries the exact value for each day or week.
 */
export const FORMULAS = {
  health: { name: "Health", line: "what its Stage expects, out of 100" },
  days: { name: "Days worked", line: "days with progress ÷ last 28" },
  pace: { name: "Pace", line: "this week ÷ average of the last 4" },
  quiet: { name: "Quiet", line: "days since progress; amber at 14" },
  happened: { name: "Went live", line: "live days ÷ work days, a week each" },
  sessions: { name: "Sessions", line: "progress under 90 min apart is one" },
  when: { name: "When", line: "progress by weekday × hour" },
  agents: { name: "Agent help", line: "agent co-authored ÷ saved work" },
} as const;

export type MeasureKey = keyof typeof FORMULAS;

/** Plain names for the timeline's lanes. */
export const LANE_WORDS: Readonly<
  Record<keyof ProjectReadings["lanes"], string>
> = {
  made: "Made progress",
  live: "Went live",
  checked: "Site checked",
  used: "People using it",
  sold: "Sold",
};

/* ---------- what a number is made of ---------- */

const KIND_WORDS: Partial<Record<EventKind, readonly [string, string]>> = {
  commit: ["commit", "commits"],
  deploy: ["production deploy", "production deploys"],
  release: ["release", "releases"],
  check: ["site check", "site checks"],
  order: ["sale", "sales"],
  measure: ["count", "counts"],
  reading: ["reading", "readings"],
};

/** "312 commits", "1 production deploy". */
export function kindWord(kind: EventKind, n: number): string {
  const [one, many] = KIND_WORDS[kind] ?? ["record", "records"];
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

const sourceName = (kind: SourceKind) => kindMark(kind).label;

/**
 * Counts by kind and source, said plainly: "312 commits, 47 production
 * deploys, from GitHub", or each with its source when there are several.
 */
export function countsWords(evidence: Evidence): string {
  if (!evidence.counts.length) {
    return "nothing read";
  }
  const sources = [...new Set(evidence.counts.map((c) => c.source))];
  if (sources.length === 1) {
    return `${evidence.counts.map((c) => kindWord(c.kind, c.n)).join(", ")}, from ${sourceName(sources[0]!)}`;
  }
  return evidence.counts
    .map((c) => `${kindWord(c.kind, c.n)} from ${sourceName(c.source)}`)
    .join(", ");
}

/** The newest records, ready for an EvidenceBody. */
export function evidenceRecords(evidence: Evidence) {
  return evidence.newest.map((record, index) => ({
    key: `${record.at}-${index}`,
    title: record.title,
    when: short.format(Date.parse(record.at)),
    href: record.url,
  }));
}
