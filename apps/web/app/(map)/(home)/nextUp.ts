import "server-only";

import { NEXT_UP } from "./limits";

import { builderRank } from "@/events/builderEvents";
import type { PublishedEvent } from "@/events/schema";
import type { FundingProgram } from "@/funding/contracts";
import type { AroundItem } from "@/listings/item";
import { eventItem, fundingItem, nightItem } from "@/listings/resolve";
import { addDays, weekStart } from "@/time/buffaloDate";

interface Dated extends AroundItem {
  readonly date: string;
}

/** 0 leads its week; see `builderRank` for how close an event is to building. */
interface Placed {
  readonly item: Dated;
  readonly place: number;
}

function place(item: AroundItem | null, at: number): Placed[] {
  return item?.date ? [{ item: { ...item, date: item.date }, place: at }] : [];
}

const byDate = (a: Placed, b: Placed) => a.item.date.localeCompare(b.item.date);

/**
 * One week's items. The few a home column shows are deadlines and Tuesday
 * night, then startup, tech and business events, then other builder events;
 * both those and the rest read in date order.
 */
function leadFirst(week: readonly Placed[]): Placed[] {
  const lead = new Set(
    [...week]
      .sort((a, b) => a.place - b.place || byDate(a, b))
      .slice(0, NEXT_UP.perWeek),
  );
  return [
    ...week.filter((each) => lead.has(each)).sort(byDate),
    ...week.filter((each) => !lead.has(each)).sort(byDate),
  ];
}

/**
 * What is coming up for people making things: the next Tuesday night, events
 * for builders, and funding with a deadline, a week at a time. The same for
 * everyone; nothing is matched to who is looking.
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
  const monday = weekStart(today);
  const all = [
    ...place(nightItem(now), 0),
    ...programs.flatMap((program) => place(fundingItem(program), 0)),
    ...events.flatMap((event) => {
      const rank = builderRank(event);
      return rank === null ? [] : place(eventItem(event, today), 1 + rank);
    }),
  ].filter(({ item }) => item.date >= today);
  return Array.from({ length: NEXT_UP.weeks }, (_, index) => {
    const start = addDays(monday, index * 7);
    const end = addDays(start, 7);
    return leadFirst(
      all.filter(({ item }) => item.date >= start && item.date < end),
    );
  }).flatMap((week) => week.map(({ item }) => item));
}
