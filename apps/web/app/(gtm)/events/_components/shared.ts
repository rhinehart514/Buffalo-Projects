import type { EcosystemGroupId, Room } from "@/data/buffalo-events";

export interface Family {
  family: string;
  dominant: EcosystemGroupId;
  instances: Room[];
  /** Primary source url for logo derivation (first non-empty instance). */
  sourceUrl: string | null;
}

export const MONTH_LABEL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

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

export function monogram(family: string): string {
  const words = family
    .replace(/[^A-Za-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) {
    return "?";
  }
  const first = words[0]!;
  if (/^[A-Z0-9]{2,}$/.test(first)) {
    return first.slice(0, 3);
  }
  if (words.length === 1) {
    return first.slice(0, 2).toUpperCase();
  }
  return words
    .slice(0, 3)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}
