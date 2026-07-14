import type { Room } from "@/data/buffalo-events";

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

type CadenceBucket = "recurring" | "upcoming" | "past";
export function cadenceBucket(room: Room, today: string): CadenceBucket {
  if (room.isRecurring) {
    return "recurring";
  }
  if (room.startDate && room.startDate >= today) {
    return "upcoming";
  }
  if (room.startDate && room.startDate < today) {
    return "past";
  }
  return "recurring";
}
