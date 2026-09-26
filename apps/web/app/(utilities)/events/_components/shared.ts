import type { EventSourceRecord } from "@/data/buffalo-events";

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
