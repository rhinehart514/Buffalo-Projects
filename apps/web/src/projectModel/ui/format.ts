import type { AgentTaskStatus } from "@/agentDelegation/contracts";
import type { ProjectGoal } from "@/projectModel/contracts";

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

export function formatInstant(iso: string, now: Date = new Date()): string {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) {
    return "";
  }
  return shortDate(value, now);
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

export function age(iso: string, now: Date = new Date()): string {
  const seconds = Math.floor((now.getTime() - new Date(iso).getTime()) / 1000);
  if (!Number.isFinite(seconds)) {
    return "";
  }
  if (seconds < 60) {
    return "just now";
  }
  if (seconds < 3600) {
    return `${Math.floor(seconds / 60)}m ago`;
  }
  if (seconds < 86_400) {
    return `${Math.floor(seconds / 3600)}h ago`;
  }
  return `${Math.floor(seconds / 86_400)}d ago`;
}

export function firstName(
  names: Readonly<Record<string, string>>,
  uid: string,
): string {
  return names[uid] ?? "An owner";
}

const TASK_STATUS_LABEL: Readonly<Record<AgentTaskStatus, string>> = {
  proposed: "Waiting to start",
  started: "Running",
  returned: "Returned",
  accepted: "Accepted",
  rejected: "Rejected",
  failed: "Failed",
  cancelled: "Cancelled",
};

export function taskStatusLabel(status: AgentTaskStatus): string {
  return TASK_STATUS_LABEL[status];
}
