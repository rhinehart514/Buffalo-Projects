/**
 * Shared utilities for proof page and project page rendering.
 */

/** Safely extract hostname from a URL string. Returns null on invalid URLs. */
export function safeHostname(url: string): string | null {
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

/** Format a date-like value into "MMM D, YYYY" or empty string on failure. */
export function formatDate(date: unknown): string {
  try {
    const d = date instanceof Date ? date : new Date(date as string);
    return isNaN(d.getTime())
      ? ""
      : d.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
  } catch {
    return "";
  }
}

type ProjectStatus = "live" | "down" | "unknown";

/** Return an emoji status dot for a project URL status. */
export function statusDot(status?: ProjectStatus): string {
  if (status === "live") {
    return "\uD83D\uDFE2";
  }
  if (status === "down") {
    return "\uD83D\uDD34";
  }
  return "\uD83D\uDFE1";
}

/** Return a human-readable label for a project URL status. */
export function statusLabel(status?: ProjectStatus): string {
  if (status === "live") {
    return "Live";
  }
  if (status === "down") {
    return "Down";
  }
  return "Unknown";
}
