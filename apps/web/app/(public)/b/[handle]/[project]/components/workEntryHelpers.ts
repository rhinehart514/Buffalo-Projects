import type { WorkEntry } from "@/types/domain";

export function toEntryDate(entry: WorkEntry): Date {
  return entry.occurredAt instanceof Date
    ? entry.occurredAt
    : new Date(entry.occurredAt);
}
