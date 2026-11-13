import type { ProjectGoal } from "@buffalo/schema";

const DAY_MS = 86_400_000;

const numberFormat = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

/** A calendar day ("2026-12-31") read as that local day, not UTC midnight. */
function localDay(day: string): Date {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
}

function shortDate(value: Date, now: Date): string {
  return value.getFullYear() === now.getFullYear()
    ? value.toLocaleDateString("en-US", { month: "short", day: "numeric" })
    : value.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
}

export function formatDay(day: string, now: Date = new Date()): string {
  return shortDate(localDay(day), now);
}

/** Whole days from today to the target day; negative once it has passed. */
export function daysUntil(day: string, now: Date = new Date()): number {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((localDay(day).getTime() - today.getTime()) / DAY_MS);
}

export function daysLeftLabel(day: string, now: Date = new Date()): string {
  const days = daysUntil(day, now);
  if (days === 0) {
    return "Due today";
  }
  if (days > 0) {
    return `${days} ${days === 1 ? "day" : "days"} left`;
  }
  const late = -days;
  return `${late} ${late === 1 ? "day" : "days"} past`;
}

/** Same reading as the server's goal distance: current over target, 0–100. */
export function goalPercent(goal: ProjectGoal): number {
  if (goal.current === null) {
    return 0;
  }
  if (goal.target === 0) {
    return goal.current <= 0 ? 100 : 0;
  }
  return Math.round(Math.min(1, Math.max(0, goal.current / goal.target)) * 100);
}
