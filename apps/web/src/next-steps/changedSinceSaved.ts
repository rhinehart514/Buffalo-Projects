import { z } from "zod";

import { eventTimeChanged } from "@/events/eventTimeChanged";
import { counted } from "@/lib/counted";
import { moneyChanged } from "@/listings/statedMoney";
import { OPENING_STATUSES } from "@/openings/contracts";
import type { Standing } from "@/openings/contracts";
import type { PublicMapItem } from "@/search/types";

/**
 * The few public facts a save remembers so the Saved view can say what
 * changed since: an event's when and where, an organization's open roles and
 * their closing dates, one job's or program's closing date and pay or amount,
 * any other opening's dates and whether it was open. Copied from the record at save time, never guessed;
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
  z.object({
    kind: z.literal("standing"),
    closesOn: z.string().max(40).nullable(),
    opensOn: z.string().max(40).nullable(),
    status: z.enum(OPENING_STATUSES),
    /** Changes when it opens again: a new deadline, season or year. */
    mark: z.string().max(40),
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

type StandingWatch = Extract<SavedWatch, { kind: "standing" }>;

/** What a save of an opening remembers of it. */
export const watchStanding = ({
  closesOn,
  opensOn,
  status,
  mark,
}: Pick<
  Standing,
  "closesOn" | "opensOn" | "status" | "mark"
>): StandingWatch => ({
  kind: "standing",
  closesOn,
  opensOn: opensOn ?? null,
  status: status ?? "open",
  mark,
});

/** A date's move in words, or that it appeared or was taken down. */
function moved(
  was: string | null,
  is: string | null,
  words: readonly [sooner: string, later: string, posted: string, gone: string],
): string[] {
  if (was === is) {
    return [];
  }
  if (!was || !is) {
    return [is ? words[2] : words[3]];
  }
  return [is < was ? words[0] : words[1]];
}

/** How a status that isn't "open" reads now, beside what was saved. */
function statusChanged(
  saved: StandingWatch,
  current: StandingWatch,
  today: string,
): string {
  if (saved.status === "later" && current.status === "ask") {
    // Our own date rules end a "later" without its page changing, so never
    // say the page dropped anything.
    return saved.opensOn && saved.opensOn <= today
      ? "opening day is here, ask them"
      : "ask them when it opens";
  }
  if (current.status === "ask") {
    // The same: the season we read may have run out, not the page changed.
    return "ask them if it’s still open";
  }
  // "later" also covers one that stopped for now, with no day to open again.
  return current.opensOn ? "now says it opens later" : "not open now";
}

function standingChanged(
  saved: StandingWatch,
  current: StandingWatch,
  today: string,
): string[] {
  const passed = !!saved.closesOn && saved.closesOn < today;
  // Its day passed and nothing newer says it is still open.
  if (
    passed &&
    !(current.closesOn ? current.closesOn >= today : current.status === "open")
  ) {
    return ["closed"];
  }
  const opened = saved.status !== "open" && current.status === "open";
  // An "ask" after a "later" says nothing of why the days went.
  const lapsed = saved.status === "later" && current.status === "ask";
  const changes = [
    ...(opened ? ["open now"] : []),
    ...(saved.status !== current.status && !opened
      ? [statusChanged(saved, current, today)]
      : []),
    // A day that has passed leaving the page isn't one taken down.
    ...(passed && !current.closesOn
      ? ["no deadline now"]
      : lapsed && !current.closesOn
        ? []
        : moved(saved.closesOn, current.closesOn, [
            "deadline moved sooner",
            "deadline moved later",
            "deadline added",
            "deadline taken down",
          ])),
    // Once open, its opening day leaving the page is no news.
    ...(current.status === "open" || (lapsed && !current.opensOn)
      ? []
      : moved(saved.opensOn, current.opensOn, [
          "opens sooner",
          "opens later",
          "opening date added",
          "opening date taken down",
        ])),
  ];
  return changes.length || saved.mark === current.mark
    ? changes
    : ["new dates"];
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
  today = "",
): string[] {
  if (!current || current.kind !== saved.kind) {
    return [];
  }
  if (saved.kind === "standing" && current.kind === "standing") {
    return standingChanged(saved, current, today);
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
