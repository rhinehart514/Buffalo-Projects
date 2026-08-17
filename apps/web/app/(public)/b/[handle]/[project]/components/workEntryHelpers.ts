import type { PublicWorkEntryClient } from "../../components/publicTypes";

export function toEntryDate(entry: PublicWorkEntryClient): Date {
  return new Date(entry.occurredAt);
}
