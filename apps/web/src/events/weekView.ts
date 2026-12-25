/**
 * What the week needs in the browser: chips, folds and which days a link
 * opens on. It imports nothing, so a client component that reads it does not
 * pull the published events and their validation into its bundle; it names
 * the two shapes it reads instead of importing the week's own types back.
 */

/** A host with this many cards on one day folds them into one stack. */
export const WEEK_FOLD_AT = 4;

/**
 * Free by the same rule as the Free events page (the `free` topic): the
 * organizer's source says so, or the title does. The Free chip, the Free tag
 * and the topic page agree because they all read this.
 */
export function isFreeCard(card: {
  readonly topics: readonly string[];
}): boolean {
  return card.topics.includes("free");
}

/** A card, or a host's cards folded into one stack. */
type ItemOf<Card> =
  | { readonly kind: "card"; readonly card: Card }
  | {
      readonly kind: "stack";
      readonly stack: {
        readonly start: number | null;
        readonly cards: readonly Card[];
      };
    };

export function itemCards<Card>(item: ItemOf<Card>): readonly Card[] {
  return item.kind === "card" ? [item.card] : item.stack.cards;
}

/** Minutes after midnight; -1, so ahead of every timed one, with no time. */
export function itemStart(
  item: ItemOf<{ readonly start: number | null }>,
): number {
  return (item.kind === "card" ? item.card.start : item.stack.start) ?? -1;
}

/** The parts of the week a link can open on: `/events?when=today|weekend`. */
export const WEEK_WHEN = ["today", "weekend"] as const;
export type WeekWhen = (typeof WEEK_WHEN)[number];

/** Friday, Saturday and Sunday by their UTC weekday (0 is Sunday). */
const WEEKEND_DAYS = new Set([5, 6, 0]);

function weekdayOf(date: string): number {
  return new Date(`${date}T12:00:00Z`).getUTCDay();
}

/**
 * The dates of the week a `when` shows: today alone, or the first run of
 * Friday to Sunday from today (the weekend under way, else the coming one).
 * With no `when`, all seven days.
 */
export function weekDatesFor(
  week: { readonly days: readonly { readonly date: string }[] },
  when: WeekWhen | null,
  today: string,
): readonly string[] {
  const dates = week.days.map((day) => day.date);
  if (when === "today") {
    return dates.includes(today) ? [today] : dates.slice(0, 1);
  }
  if (when === "weekend") {
    const from = dates.filter((date) => date >= today);
    const first = from.findIndex((date) => WEEKEND_DAYS.has(weekdayOf(date)));
    if (first < 0) {
      return dates;
    }
    const rest = from.slice(first);
    const end = rest.findIndex((date) => !WEEKEND_DAYS.has(weekdayOf(date)));
    return end < 0 ? rest : rest.slice(0, end);
  }
  return dates;
}
