import type { Milestone, WorkEntry } from "@/types/domain";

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
  title: string;
  date: Date;
  actor: LogActor;
  projectId?: string;
}

/**
 * Map a stored source (+ agentDrafted flag) to a visible actor. Accepts a
 * plain string so future MCP/CLI sources attribute correctly before the
 * WorkEntrySource type is widened to write them.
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

function toDate(value: Date | string | undefined | null): Date {
  if (!value) {
    return new Date(0);
  }
  return value instanceof Date ? value : new Date(value);
}

/** Union work entries + milestones into one reverse-chronological log. */
export function buildWorkLog(
  workEntries: WorkEntry[],
  milestones: Milestone[],
): LogEntry[] {
  const fromEntries: LogEntry[] = workEntries.map((entry) => ({
    id: `we_${entry.id}`,
    title: entry.title,
    date: toDate(entry.occurredAt ?? entry.createdAt),
    actor: describeActor(entry.source),
    projectId: entry.projectId,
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
