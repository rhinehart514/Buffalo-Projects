import "server-only";

import type { CallEvent } from "./callEventContract";

import { getEventsSnapshot } from "@/events/publicIndex";
import { searchEvents } from "@/events/search";
import { todayIso } from "@/time/buffaloDate";

/**
 * Events coming up that a project could be brought to. They are the ones the
 * calendar ranks as most useful to people who build; that rank orders the
 * list and is never shown as a fact.
 */
const WINDOW_DAYS = 30;
const MOST = 8;

export function upcomingCallEvents(now: Date = new Date()): CallEvent[] {
  const today = todayIso(now);
  const to = new Date(
    Date.parse(`${today}T12:00:00Z`) + WINDOW_DAYS * 86_400_000,
  )
    .toISOString()
    .slice(0, 10);
  const { matches } = searchEvents(getEventsSnapshot(today).events, {
    text: null,
    from: today,
    to,
    host: null,
    type: null,
    offset: 0,
    limit: 500,
  });
  // Something that repeats is one call, at its next date.
  const seen = new Set<string>();
  return matches
    .filter(({ event }) => (event.builderFit ?? 0) >= 2)
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate))
    .filter(({ event }) => {
      const key = `${event.name}\n${event.host}`.toLowerCase();
      return seen.has(key) ? false : Boolean(seen.add(key));
    })
    .sort(
      (a, b) =>
        (b.event.builderFit ?? 0) - (a.event.builderFit ?? 0) ||
        a.nextDate.localeCompare(b.nextDate),
    )
    .slice(0, MOST)
    .map(({ event, nextDate }) => ({
      id: event.id,
      name: event.name,
      host: event.host,
      date: nextDate,
      href: `/events/${event.id}`,
      image: event.imagePath ?? null,
    }));
}
