import { z } from "zod";

import type { PublicMapItem } from "@/map/types";

/**
 * The few public facts a save remembers so the Saved view can say what
 * changed since: an event's when and where, an organization's open roles and
 * their closing dates. Copied from the record at save time, never guessed;
 * a save from before this field has none and shows no change.
 */
export const savedWatchSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("event"),
    when: z.string().max(400),
    venue: z.string().max(400),
  }),
  z.object({
    kind: z.literal("job"),
    openings: z
      .array(
        z.object({
          id: z.string().max(400),
          deadline: z.string().max(40).nullable(),
        }),
      )
      .max(1000),
  }),
]);
export type SavedWatch = z.infer<typeof savedWatchSchema>;

/** The parts of a map record a save compares; any `PublicMapItem` is one. */
export type WatchedItem = Pick<
  PublicMapItem,
  "kind" | "facts" | "locationLabel"
> & {
  openings?: readonly { id: string; deadline: string | null }[] | undefined;
};

export function watchOf(item: WatchedItem): SavedWatch | null {
  if (item.kind === "event") {
    return {
      kind: "event",
      when: item.facts[0] ?? "",
      venue: item.locationLabel,
    };
  }
  if (item.kind === "job" && item.openings) {
    return {
      kind: "job",
      openings: item.openings.map((opening) => ({
        id: opening.id,
        deadline: opening.deadline,
      })),
    };
  }
  return null;
}

function counted(n: number, one: string, many: string) {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

/**
 * What is different now from what was saved, in a few words each
 * ("new time", "2 new roles", "closes sooner"). Empty when nothing changed.
 */
export function changedSinceSaved(
  saved: SavedWatch,
  now: WatchedItem,
): string[] {
  const current = watchOf(now);
  if (!current || current.kind !== saved.kind) {
    return [];
  }
  if (saved.kind === "event" && current.kind === "event") {
    return [
      ...(saved.when !== current.when ? ["new time"] : []),
      ...(saved.venue !== current.venue ? ["new place"] : []),
    ];
  }
  if (saved.kind !== "job" || current.kind !== "job") {
    return [];
  }
  const before = new Map(saved.openings.map((o) => [o.id, o.deadline]));
  const after = new Set(current.openings.map((o) => o.id));
  const added = current.openings.filter((o) => !before.has(o.id)).length;
  const gone = saved.openings.filter((o) => !after.has(o.id)).length;
  let sooner = false;
  let later = false;
  for (const opening of current.openings) {
    const was = before.get(opening.id);
    if (was === undefined || !opening.deadline || opening.deadline === was) {
      continue;
    }
    // A closing date that appears, or moves earlier, means less time.
    if (opening.deadline && (!was || opening.deadline < was)) {
      sooner = true;
    } else {
      later = true;
    }
  }
  return [
    ...(added ? [counted(added, "new role", "new roles")] : []),
    ...(gone ? [counted(gone, "role closed", "roles closed")] : []),
    ...(sooner ? ["closes sooner"] : later ? ["closes later"] : []),
  ];
}
