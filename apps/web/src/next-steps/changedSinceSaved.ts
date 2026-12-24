import { z } from "zod";

import { eventTimeChanged } from "@/events/eventTimeChanged";
import { counted } from "@/lib/counted";
import { moneyChanged } from "@/listings/statedMoney";
import type { PublicMapItem } from "@/search/types";

/**
 * The few public facts a save remembers so the Saved view can say what
 * changed since: an event's when and where, an organization's open roles and
 * their closing dates, one job's or program's closing date and pay or amount. Copied from the record at save time, never guessed;
 * a save from before this field has none and shows no change. `when` and
 * `detail` are the words shown that day, compared by what they state.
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
  z.object({
    kind: z.enum(["opening", "funding"]),
    date: z.string().max(40).nullable(),
    detail: z.string().max(400).nullable(),
    /** The day a program said it opens; absent on saves from before 12/24. */
    opensAt: z.string().max(40).nullable().optional(),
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

/** What a save of one job or one program remembers of it. */
export function watchListing(
  kind: "job" | "funding",
  listing: {
    date: string | null;
    detail: string | null;
    opensAt?: string | null | undefined;
  },
): SavedWatch {
  const { date, detail, opensAt } = listing;
  return kind === "job"
    ? { kind: "opening", date, detail }
    : { kind, date, detail, opensAt: opensAt ?? null };
}

/**
 * What is different now from what was saved, in a few words each
 * ("new time", "2 new roles", "closes sooner"). Empty when nothing changed.
 * A role that isn't listed now counts as closed only when `roleClosed` says
 * its source showed that.
 */
export function changedSinceSaved(
  saved: SavedWatch,
  current: SavedWatch | null,
  roleClosed: (id: string) => boolean,
): string[] {
  if (!current || current.kind !== saved.kind) {
    return [];
  }
  if (saved.kind === "event" && current.kind === "event") {
    return [
      ...(eventTimeChanged(saved.when, current.when) ? ["new time"] : []),
      ...(saved.venue !== current.venue ? ["new place"] : []),
    ];
  }
  if (
    (saved.kind === "opening" || saved.kind === "funding") &&
    (current.kind === "opening" || current.kind === "funding")
  ) {
    return [
      ...(current.date && current.date !== saved.date
        ? [
            !saved.date || current.date < saved.date
              ? "closes sooner"
              : "closes later",
          ]
        : []),
      ...(saved.opensAt && current.opensAt && current.opensAt !== saved.opensAt
        ? [current.opensAt < saved.opensAt ? "opens sooner" : "opens later"]
        : []),
      ...(current.detail &&
      (!saved.detail || moneyChanged(saved.detail, current.detail))
        ? [saved.kind === "opening" ? "new pay" : "new amount"]
        : []),
    ];
  }
  if (saved.kind !== "job" || current.kind !== "job") {
    return [];
  }
  const before = new Map(saved.openings.map((o) => [o.id, o.deadline]));
  const after = new Set(current.openings.map((o) => o.id));
  const added = current.openings.filter((o) => !before.has(o.id)).length;
  const gone = saved.openings.filter(
    (o) => !after.has(o.id) && roleClosed(o.id),
  ).length;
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
