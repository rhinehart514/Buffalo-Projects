import { commitDataSchema, type CommitAgent } from "@buffalo/schema";

// Agent help (docs/product.md, 12/14): of the commits a connected repository
// itself recorded, the share whose message names an AI agent as co-author.
// Pure, over the same twelve Buffalo-day weeks as measures.ts. The caller
// hands it only events a source's own reader wrote (readBySource, or
// sourceStandsBehind for what may be public). It measures a Project, never a
// person.

/** Twelve weeks, the window every chart shares (measures.ts MEASURE_DAYS). */
const WINDOW_DAYS = 84;
const WEEKS = WINDOW_DAYS / 7;
const ZONE = "America/New_York";

export interface AgentHelpEvent {
  readonly kind: string;
  /** When it happened, as the source said. */
  readonly at: string;
  readonly data?: unknown;
}

export interface AgentHelp {
  /** Commits each week, oldest week first. */
  readonly commits: readonly number[];
  /** Commits each week an agent co-wrote. */
  readonly agentCommits: readonly number[];
  /** agentCommits ÷ commits each week; null in a week with no commits. */
  readonly share: readonly (number | null)[];
  /** The same over all twelve weeks; null with no commits at all. */
  readonly overall: number | null;
  /** Which agents helped, most commits first. */
  readonly agents: readonly {
    readonly agent: CommitAgent;
    readonly commits: number;
  }[];
}

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Buffalo calendar day as a day number, so differences are whole days. */
function dayNumber(instant: number): number {
  return Math.floor(
    Date.parse(`${dayFormat.format(instant)}T00:00:00Z`) / 86_400_000,
  );
}

/** The agents a stored commit names; none when it carries no agent data. */
export function agentsOf(event: AgentHelpEvent): readonly CommitAgent[] {
  return commitDataSchema.safeParse(event.data).data?.agents ?? [];
}

export function agentHelp(
  events: readonly AgentHelpEvent[],
  now: Date,
): AgentHelp {
  const first = dayNumber(now.getTime()) - WINDOW_DAYS + 1;
  const commits = Array.from({ length: WEEKS }, () => 0);
  const agentCommits = Array.from({ length: WEEKS }, () => 0);
  const byAgent = new Map<CommitAgent, number>();
  for (const event of events) {
    const at = Date.parse(event.at);
    if (event.kind !== "commit" || !Number.isFinite(at) || at > now.getTime()) {
      continue;
    }
    const day = dayNumber(at) - first;
    if (day < 0) {
      continue;
    }
    const week = Math.floor(day / 7);
    commits[week]! += 1;
    const agents = agentsOf(event);
    if (agents.length) {
      agentCommits[week]! += 1;
      for (const agent of agents) {
        byAgent.set(agent, (byAgent.get(agent) ?? 0) + 1);
      }
    }
  }
  const total = commits.reduce((a, b) => a + b, 0);
  const helped = agentCommits.reduce((a, b) => a + b, 0);
  return {
    commits,
    agentCommits,
    share: commits.map((n, w) => (n ? agentCommits[w]! / n : null)),
    overall: total ? helped / total : null,
    agents: [...byAgent]
      .map(([agent, n]) => ({ agent, commits: n }))
      .sort((a, b) => b.commits - a.commits || a.agent.localeCompare(b.agent)),
  };
}
