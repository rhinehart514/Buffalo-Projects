import type { EventSourceRecord } from "@/data/buffalo-events";

export function todayIso(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

type CadenceBucket = "recurring" | "upcoming" | "past";
export function cadenceBucket(
  room: EventSourceRecord,
  today: string,
): CadenceBucket {
  const isInactive = /\b(past|stale|inactive|closed)\b/i.test(room.status);

  if (isInactive) {
    return "past";
  }

  if (room.isRecurring) {
    return "recurring";
  }
  if (room.startDate && room.startDate >= today) {
    return "upcoming";
  }
  if (room.startDate && room.startDate < today) {
    return "past";
  }
  return "past";
}
