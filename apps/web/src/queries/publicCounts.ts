import type { BuffaloNowProjection } from "./buffaloNow";

import type { PublishedEvent } from "@/events/schema";
import { buildEventWeek } from "@/events/week";

/**
 * The counts every surface shows (the sidebar, /events, the home answers),
 * read from one projection so no two surfaces can disagree. Each carries the
 * window it counts, and the words for it go wherever the number does.
 */
export type CountWindow = "today" | "this week" | "upcoming";

export interface PublicCount {
  readonly count: number;
  readonly window: CountWindow;
}

export interface PublicCounts {
  /** Openings listed today. */
  readonly jobs: PublicCount;
  /** Occurrences in the seven days from today: the week on /events. */
  readonly eventsThisWeek: PublicCount;
  /** Every upcoming event, a repeating series counted once. */
  readonly eventsUpcoming: PublicCount;
}

const noHostPages = () => null;

export function publicCounts(
  projection: BuffaloNowProjection,
  events: readonly PublishedEvent[],
  today: string,
): PublicCounts {
  const { counts } = projection.data;
  return {
    jobs: { count: counts.currentOpenings, window: "today" },
    eventsThisWeek: {
      count: buildEventWeek(events, today, noHostPages).count,
      window: "this week",
    },
    eventsUpcoming: { count: counts.upcomingEvents, window: "upcoming" },
  };
}

/** "427 this week", "1,680 upcoming", "3,724 today". */
export function countLabel({ count, window }: PublicCount): string {
  return `${count.toLocaleString("en-US")} ${window}`;
}
