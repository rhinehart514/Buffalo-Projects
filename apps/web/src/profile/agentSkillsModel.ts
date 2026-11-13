// How an agent skill's last run reads on Team. Pure, client-safe.

import type { TeamAgentSkill } from "@/agentSkills/contracts";

const DAY_MS = 86_400_000;

export interface RunWords {
  /** "3 days ago". */
  readonly when: string;
  /** One word: how it went. A result's own words when it left one. */
  readonly how: string;
  readonly tone: "good" | "bad" | "quiet";
}

/** The last run in words, or null when nothing has run it. */
export function runWords(
  skill: Pick<TeamAgentSkill, "lastRun" | "handoffs">,
  nowMs: number,
): RunWords | null {
  const run = skill.lastRun;
  if (!run) {
    return null;
  }
  const days = Math.floor((nowMs - Date.parse(run.at)) / DAY_MS);
  const when =
    days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
  if (run.outcome === "failed") {
    return { when, how: "failed", tone: "bad" };
  }
  if (run.outcome === "done") {
    return { when, how: "done", tone: "good" };
  }
  return {
    when,
    how: run.verdict ?? "posted",
    tone: run.tone === "yes" ? "good" : run.tone === "no" ? "bad" : "quiet",
  };
}

/** "4 of 5 ok" once hand-offs have finished; nothing before. */
export function handoffWords(handoffs: TeamAgentSkill["handoffs"]): string {
  const total = handoffs.done + handoffs.failed;
  return total === 0 ? "" : `${handoffs.done} of ${total} ok`;
}
