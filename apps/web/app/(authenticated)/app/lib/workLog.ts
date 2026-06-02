import type {
  Milestone,
  WorkEntry,
  WorkEntryContributionStatus,
} from "@/types/domain";

// Unified "work log" read-model: one stream over WorkEntry + Milestone.
// Per WORK-SPEC.md §2.1 this is a view, not a storage merge — no migration.

export type LogActorKind = "you" | "github" | "agent" | "cli";

export interface LogActor {
  kind: LogActorKind;
  /** Reader-facing attribution, e.g. "logged by your AI co-pilot". */
  label: string;
}

export interface LogEntry {
  id: string;
  sourceEntryId?: string;
  title: string;
  annotation?: string;
  date: Date;
  actor: LogActor;
  projectId?: string;
  visibility?: WorkEntry["visibility"];
  contributionStatus?: WorkEntryContributionStatus;
  /** When > 1, this row summarizes a collapsed burst (e.g. "12 commits"). */
  count?: number;
}

/** A time-bucketed slice of the log, e.g. "This week" or "May 2026". */
interface LogGroup {
  label: string;
  entries: LogEntry[];
}

/**
 * Map a stored source (+ agentDrafted flag) to a visible actor. `mcp`, `cli`,
 * and `agent` are first-class WorkEntrySource values that integrations write
 * directly (see /api/builder/work-entries). Takes a plain string so it also
 * maps the raw `github_commit`/`github_release` events and tolerates any
 * unknown/legacy source by falling back to "added by you".
 */
export function describeActor(
  source?: string,
  agentDrafted?: boolean,
): LogActor {
  if (agentDrafted) {
    return { kind: "agent", label: "logged by your AI co-pilot" };
  }
  switch (source) {
    case "github_commit":
    case "github_release":
    case "github":
      return { kind: "github", label: "from GitHub" };
    case "agent-draft":
    case "agent":
    case "mcp":
      return { kind: "agent", label: "logged by your AI co-pilot" };
    case "cli":
      return { kind: "cli", label: "via buffalo push" };
    default:
      return { kind: "you", label: "added by you" };
  }
}

/**
 * Coerce any stored date representation into a usable Date. Handles JS Dates,
 * ISO strings, Firestore Timestamps (`.toDate()`), and the raw
 * `{seconds,nanoseconds}` / `{_seconds,_nanoseconds}` shapes a Timestamp
 * degrades to when it crosses a plain JSON boundary (e.g. NextResponse.json).
 * Anything unparseable sorts to the epoch rather than poisoning the sort
 * comparator with NaN, which silently scrambles the log order.
 */
function toDate(value: unknown): Date {
  if (!value) {
    return new Date(0);
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? new Date(0) : value;
  }
  if (typeof value === "string" || typeof value === "number") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? new Date(0) : parsed;
  }
  if (typeof value === "object") {
    const ts = value as {
      toDate?: () => Date;
      seconds?: number;
      _seconds?: number;
    };
    if (typeof ts.toDate === "function") {
      const fromTs = ts.toDate();
      return Number.isNaN(fromTs.getTime()) ? new Date(0) : fromTs;
    }
    const seconds = ts.seconds ?? ts._seconds;
    if (typeof seconds === "number") {
      return new Date(seconds * 1000);
    }
  }
  return new Date(0);
}

/** Union work entries + milestones into one reverse-chronological log. */
export function buildWorkLog(
  workEntries: WorkEntry[],
  milestones: Milestone[],
): LogEntry[] {
  const fromEntries: LogEntry[] = workEntries.map((entry) => ({
    id: `we_${entry.id}`,
    sourceEntryId: entry.id,
    title: entry.title,
    annotation: entry.annotation,
    date: toDate(entry.occurredAt ?? entry.createdAt),
    actor: describeActor(entry.source),
    projectId: entry.projectId,
    visibility: entry.visibility,
    contributionStatus: entry.contributionStatus,
  }));

  const fromMilestones: LogEntry[] = milestones.map((milestone) => ({
    id: `ms_${milestone.id}`,
    title: milestone.shipped,
    date: toDate(milestone.publishedAt ?? milestone.createdAt),
    actor: describeActor(milestone.source, milestone.agentDrafted),
    projectId: milestone.projectId,
  }));

  return [...fromEntries, ...fromMilestones].sort(
    (a, b) => b.date.getTime() - a.date.getTime(),
  );
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Bucket a reverse-chronological log into time groups for the hub stream
 * (WORK-SPEC §4.2: "This week → earlier"). Recent entries land under "This
 * week"; everything older groups by month ("May 2026"). Input is assumed
 * sorted newest-first (buildWorkLog guarantees it), so groups emit in that
 * order and entries within a group keep it. `now` is injected for testability.
 *
 * Replaces the previous flat `.slice(0, 12)` cap, which silently hid a
 * builder's older work — the full stream is the point of the log.
 */
export function groupLogEntries(
  entries: LogEntry[],
  now: Date = new Date(),
): LogGroup[] {
  const groups: LogGroup[] = [];
  const byLabel = new Map<string, LogGroup>();

  for (const entry of entries) {
    const withinWeek = now.getTime() - entry.date.getTime() < WEEK_MS;
    const label = withinWeek
      ? "This week"
      : entry.date.toLocaleDateString("en-US", {
          month: "long",
          year: "numeric",
        });

    let group = byLabel.get(label);
    if (!group) {
      group = { label, entries: [] };
      byLabel.set(label, group);
      groups.push(group);
    }
    group.entries.push(entry);
  }

  return groups;
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Collapse a GitHub firehose: consecutive same-day, same-project commit rows
 * merge into one "N commits" summary (GitHub's own activity pattern). Only
 * runs of github-sourced entries collapse; manual, agent, CLI, and milestone
 * entries always stay as individual rows. Input is assumed newest-first.
 */
export function collapseBursts(entries: LogEntry[]): LogEntry[] {
  const out: LogEntry[] = [];
  let i = 0;
  while (i < entries.length) {
    const head = entries[i]!;
    if (head.actor.kind === "github") {
      let j = i + 1;
      while (
        j < entries.length &&
        entries[j]!.actor.kind === "github" &&
        entries[j]!.projectId === head.projectId &&
        sameDay(entries[j]!.date, head.date)
      ) {
        j++;
      }
      const run = j - i;
      if (run > 1) {
        out.push({ ...head, title: `${run} commits`, count: run });
        i = j;
        continue;
      }
    }
    out.push(head);
    i++;
  }
  return out;
}
