import "server-only";

import { NEXT_UP } from "./limits";

import type { PublishedEvent } from "@/events/schema";
import { isForBuilders } from "@/events/week";
import type { FundingProgram } from "@/funding/contracts";
import { eventItem, fundingItem, nightItem } from "@/projectRecord/addable";
import type { AroundItem } from "@/projectRecord/added";
import { addDays, weekStart } from "@/time/buffaloDate";

/**
 * What is coming up for people making things: the next Tuesday night, events
 * on the topics /events marks for builders, and funding with a deadline, in
 * date order. The same for everyone; nothing is matched or ranked.
 */
export function nextForBuilders({
  events,
  programs,
  today,
  now,
}: {
  /** Upcoming events, each series once. */
  events: readonly PublishedEvent[];
  /** Open programs. */
  programs: readonly FundingProgram[];
  today: string;
  now: Date;
}): AroundItem[] {
  const end = addDays(weekStart(today), NEXT_UP.weeks * 7);
  return [
    nightItem(now),
    ...events
      .filter(isForBuilders)
      .flatMap((event) => eventItem(event, today) ?? []),
    ...programs.map(fundingItem),
  ]
    .filter((item) => item.date && item.date >= today && item.date < end)
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
}
