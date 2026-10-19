import type { WorkEntry } from "@/types/domain";

// The hub "work log" read-model: one stream over work entries. WorkEntry is
// the sole live work ledger (ADR 0002), so every row shares one stored shape;
// milestone-grade entries carry a narrative rather than living in a separate
// collection.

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
  /** When > 1, this row summarizes a collapsed burst (e.g. "12 commits"). */
  count?: number;
}

const VISIBILITY_LABEL: Record<WorkEntry["visibility"], string> = {
  public: "Public",
  project: "Project members",
  private: "Private",
};

/** Reader-facing label for who can see a work entry. */
export function workVisibilityLabel(
  visibility: WorkEntry["visibility"],
): string {
  return VISIBILITY_LABEL[visibility];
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

/**
 * Build the reverse-chronological hub log from work entries. Because WorkEntry
 * is the sole live work ledger (ADR 0002), it is the one stored shape—
 * milestone-grade entries carry a `narrative`, so there is no separate
 * milestone list to union.
 */
export function buildWorkLog(workEntries: WorkEntry[]): LogEntry[] {
  return workEntries
    .map((entry) => ({
      id: `we_${entry.id}`,
      sourceEntryId: entry.id,
      title: entry.narrative?.shipped || entry.title,
      annotation: entry.annotation,
      date: toDate(entry.occurredAt ?? entry.createdAt),
      actor: describeActor(entry.source, entry.agentDrafted),
      projectId: entry.projectId,
      visibility: entry.visibility,
    }))
    .sort((a, b) => b.date.getTime() - a.date.getTime());
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Bucket a reverse-chronological log into time groups for the hub stream
 * (current product behavior: "This week → earlier"). Recent entries land under "This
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
