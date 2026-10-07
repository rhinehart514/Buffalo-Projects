import type { EntryForSkills } from "../extract";

let sequence = 0;

/** A WorkEntry as extraction reads it. */
export function entry(overrides: Partial<EntryForSkills> = {}): EntryForSkills {
  sequence += 1;
  return {
    id: `entry-${String(sequence).padStart(3, "0")}`,
    title: "Untitled",
    source: "manual",
    visibility: "private",
    occurredAt: new Date("2026-10-06T22:00:00Z"),
    ...overrides,
  };
}
