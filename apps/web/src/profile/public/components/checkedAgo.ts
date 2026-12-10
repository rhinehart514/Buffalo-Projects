import { timeAgo } from "@/time/ago";

export { timeAgo };

/** "checked 3 hours ago": when a line or project was last read at its source. */
export function checkedAgo(iso: string | null, now?: number): string {
  return iso ? `checked ${timeAgo(iso, now)}` : "not checked yet";
}
