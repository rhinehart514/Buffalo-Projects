import { lookedLabel } from "@/jobs/SinceYouLooked";
import { formatBuffaloDate } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

const shortDay = (ms: number) =>
  formatBuffaloDate(new Date(ms).toISOString(), {
    month: "short",
    year: undefined,
  });

/** "today", "yesterday", "Monday", else "Dec 2". */
export function dayWord(iso: string, now: number): string {
  const at = Date.parse(iso);
  const day = shortDay(at);
  if (day === shortDay(now)) {
    return "today";
  }
  if (day === shortDay(now - DAY_MS)) {
    return "yesterday";
  }
  return now - at < 6 * DAY_MS ? lookedLabel(at, now) : day;
}
