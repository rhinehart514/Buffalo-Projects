import type { BuildCycle } from "./contracts";

import { addDays, calendarDay, dayNumber } from "@/building/calendar";

export function cycleProgress(cycle: BuildCycle, now: Date) {
  const today = calendarDay(now);
  const through =
    cycle.endedOn && cycle.endedOn < today ? cycle.endedOn : today;
  const elapsed = Math.max(0, dayNumber(through) - dayNumber(cycle.startedOn));
  const pausedDays = cycle.pauses.reduce((total, pause) => {
    const start = pause.from > cycle.startedOn ? pause.from : cycle.startedOn;
    const end =
      pause.through && pause.through < through ? pause.through : through;
    return total + Math.max(0, dayNumber(end) - dayNumber(start));
  }, 0);
  const activeDays = Math.max(0, elapsed - pausedDays);
  const periodDays = cycle.durationWeeks * 7;
  return {
    week: Math.min(cycle.durationWeeks, Math.floor(activeDays / 7) + 1),
    activeDays,
    pausedDays,
    remainingDays: Math.max(0, periodDays - activeDays),
    timeboxEnded: activeDays >= periodDays,
    targetDate: addDays(cycle.startedOn, periodDays + pausedDays),
    targetDateIsProvisional: cycle.status === "paused",
    status: cycle.status,
    timeZone: "America/New_York",
  };
}

export function transitionCycle(
  cycle: BuildCycle,
  action: "pause" | "resume" | "finish" | "withdraw",
  today: string,
): BuildCycle {
  dayNumber(today);
  if (today < cycle.startedOn)
    {throw new RangeError("The clock predates enrollment");}
  if (["completed", "withdrawn"].includes(cycle.status))
    {throw new RangeError("This cycle has ended; start a new one instead");}
  if (action === "pause") {
    if (cycle.status !== "running")
      {throw new RangeError("Only a running cycle can pause");}
    return {
      ...cycle,
      status: "paused",
      pauses: [...cycle.pauses, { from: today, through: null }],
    };
  }
  if (action === "resume") {
    if (cycle.status !== "paused")
      {throw new RangeError("Only a paused cycle can resume");}
    return {
      ...cycle,
      status: "running",
      pauses: cycle.pauses.map((pause) =>
        pause.through === null ? { ...pause, through: today } : pause,
      ),
    };
  }
  return {
    ...cycle,
    status: action === "finish" ? "completed" : "withdrawn",
    endedOn: today,
    pauses: cycle.pauses.map((pause) =>
      pause.through === null ? { ...pause, through: today } : pause,
    ),
  };
}
