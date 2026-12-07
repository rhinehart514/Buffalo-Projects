import { fundingAgentPrompt } from "./agentPrompt";
import type { FundingProgram } from "./contracts";

import { formatBuffaloDate } from "@/time/buffaloDate";

/** The organizer's own site, said as a host: "43north.org". */
export function sourceHost(url: string): string {
  return new URL(url).hostname.replace(/^www\./u, "");
}

/** What it awards, in our restatement of its quote; null when the page doesn't say. */
export function fundingAward(program: FundingProgram): string | null {
  return program.facts.find((fact) => fact.field === "award")?.text ?? null;
}

/** When to apply, said short: "Dec 15", "Rolling", "Opens Jan 15". */
export function fundingWhen(program: FundingProgram): string {
  const short = { month: "short", year: undefined } as const;
  if (program.status === "rolling") {
    return "Rolling";
  }
  if (program.status === "upcoming") {
    return program.opensAt
      ? `Opens ${formatBuffaloDate(program.opensAt, short)}`
      : "Opening soon";
  }
  return formatBuffaloDate(program.deadline ?? "", short);
}

/** A deadline within fourteen days of today. */
export function fundingDueSoon(
  program: FundingProgram,
  today: string,
): boolean {
  if (program.status !== "deadline" || !program.deadline) {
    return false;
  }
  const days =
    (Date.parse(`${program.deadline}T12:00:00Z`) -
      Date.parse(`${today}T12:00:00Z`)) /
    86_400_000;
  return days >= 0 && days <= 14;
}

/** What the action row needs for one program. */
export function fundingActionProps(program: FundingProgram) {
  const apply = program.applyUrl ?? program.sourceUrl;
  const dated = program.status !== "rolling";
  return {
    applyUrl: apply,
    applyHost: sourceHost(apply),
    calendarHref: dated
      ? `/funding/${encodeURIComponent(program.id)}/calendar.ics`
      : null,
    calendarLabel:
      program.status === "upcoming"
        ? "Remind me when it opens"
        : "Add the deadline to my calendar",
    agentPrompt: fundingAgentPrompt(program),
  };
}
