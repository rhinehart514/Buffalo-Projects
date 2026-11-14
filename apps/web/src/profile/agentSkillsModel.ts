// How an agent skill's last run reads on Team. Pure, client-safe.

import type { TeamAgentSkill } from "@/agentSkills/contracts";

const DAY_MS = 86_400_000;

export interface RunWords {
  /** "3 days ago". */
  readonly when: string;
  /** How it went, capitalised: "Failed", "Passed", "Scored 74". */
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
    return { when, how: "Failed", tone: "bad" };
  }
  if (run.outcome === "done") {
    return { when, how: "Done", tone: "good" };
  }
  return {
    when,
    how: verdictWords(run.verdict),
    tone: run.tone === "yes" ? "good" : run.tone === "no" ? "bad" : "quiet",
  };
}

/** "4 of 5 ok" once hand-offs have finished; nothing before. */
export function handoffWords(handoffs: TeamAgentSkill["handoffs"]): string {
  const total = handoffs.done + handoffs.failed;
  return total === 0 ? "" : `${handoffs.done} of ${total} ok`;
}

/** A result's own word, said the same way as the others. */
function verdictWords(verdict: string | null): string {
  const word = verdict?.trim();
  if (!word) {
    return "Posted";
  }
  if (/^-?\d+(\.\d+)?%?$/.test(word)) {
    return `Scored ${word}`;
  }
  const lower = word.toLowerCase();
  if (lower === "pass") {
    return "Passed";
  }
  if (lower === "fail") {
    return "Failed";
  }
  return word.charAt(0).toUpperCase() + word.slice(1);
}
