import type { PublicWorkEntryClient } from "@/composition/publicBuilderTypes";

export function toEntryDate(entry: PublicWorkEntryClient): Date {
  return new Date(entry.occurredAt);
}
