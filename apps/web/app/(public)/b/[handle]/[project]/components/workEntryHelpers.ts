import type { WorkEntry } from "@/types/accelerator";

export function sourceLabel(entry: WorkEntry): string {
  switch (entry.source) {
    case "github_commit":
      return "GitHub";
    case "github_release":
      return "Release";
    case "manual":
      return "Manual";
    default:
      return "Work";
  }
}

export function sourceIcon(entry: WorkEntry): string {
  switch (entry.source) {
    case "github_commit":
    case "github_release":
      return "G";
    default:
      return "•";
  }
}

export function formatRelativeDate(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) {
    return "Today";
  }
  if (diffDays === 1) {
    return "Yesterday";
  }
  if (diffDays < 7) {
    return `${diffDays}d ago`;
  }
  if (diffDays < 30) {
    return `${Math.floor(diffDays / 7)}w ago`;
  }
  if (diffDays < 365) {
    return `${Math.floor(diffDays / 30)}mo ago`;
  }
  return `${Math.floor(diffDays / 365)}y ago`;
}

export function formatGitHubDate(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffDays === 0) {
    return "Today";
  }
  if (diffDays === 1) {
    return "Yesterday";
  }
  if (diffDays < 7) {
    return `${diffDays}d ago`;
  }
  if (diffDays < 30) {
    return `${Math.floor(diffDays / 7)}w ago`;
  }
  return `${Math.floor(diffDays / 30)}mo ago`;
}

export function formatPacketDate(value: Date | string | undefined): string {
  if (!value) {
    return "No date yet";
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "No date yet";
  }
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function toEntryDate(entry: WorkEntry): Date {
  return entry.occurredAt instanceof Date
    ? entry.occurredAt
    : new Date(entry.occurredAt);
}
