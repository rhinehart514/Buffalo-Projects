import "server-only";

import type { CallEvent } from "./eventContract";

import { isPostedEventId } from "@/events/organizationRecord";
import { getEventsSnapshot } from "@/events/publicIndex";
import { searchEvents } from "@/events/search";
import { todayIso } from "@/time/buffaloDate";
import type { WantKind } from "@/wants/contracts";

/**
 * Events coming up a person could go to, with or without something they made.
 * The ones that serve what they said they're after come first; then the ones
 * the calendar ranks as most useful to people who build. That rank orders the
 * list and is never shown as a fact.
 */
const WINDOW_DAYS = 30;
const MOST = 10;
/** Events an Organization posted here are kept beside those, up to this many. */
const MOST_POSTED = 5;

/** Words in an event's own name, type or audience that serve a want. */
const SERVES: Partial<Record<WantKind, RegExp>> = {
  job: /\b(?:job|career|hiring|employ\w*|resume|workforce|recruit\w*)\b/i,
  internship: /\b(?:career|intern\w*|job|hiring|student|resume)\b/i,
  clients:
    /\b(?:market\w*|craft|fair|vendor\w*|pop[- ]?up|makers?|bazaar|expo|small business|artisan|shop local|holiday market)\b/i,
  users: /\b(?:demo|showcase|expo|launch|pitch|market)\b/i,
  collaborator:
    /\b(?:meet ?up|hack\w*|build\w*|cowork\w*|founders?|networking|startup|community night)\b/i,
  money: /\b(?:pitch|grant|fund\w*|investor\w*|competition|capital|loan)\b/i,
  skill: /\b(?:workshop|class|training|bootcamp|course|lesson|learn\w*)\b/i,
};

export function upcomingCallEvents(
  now: Date = new Date(),
  wants: readonly WantKind[] = [],
): CallEvent[] {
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
  const patterns = wants.flatMap((want) => {
    const pattern = SERVES[want];
    return pattern ? [{ want, pattern }] : [];
  });
  // Something that repeats is one call, at its next date.
  const seen = new Set<string>();
  const ranked = matches
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate))
    .filter(({ event }) => {
      const key = `${event.name}\n${event.host}`.toLowerCase();
      return seen.has(key) ? false : Boolean(seen.add(key));
    })
    .map(({ event, nextDate }) => {
      const words = [event.name, event.type, event.audience].join(" ");
      const served = patterns.findIndex(({ pattern }) => pattern.test(words));
      return { event, nextDate, served };
    })
    // An Organization that posts an event here is told it shows on This
    // week, so its event is kept whatever the calendar's rank says of it.
    .filter(
      ({ event, served }) =>
        served >= 0 ||
        (event.builderFit ?? 0) >= 2 ||
        isPostedEventId(event.id),
    )
    .sort(
      (a, b) =>
        // Served first, in the order the person ranked their wants.
        (a.served < 0 ? 99 : a.served) - (b.served < 0 ? 99 : b.served) ||
        (b.event.builderFit ?? 0) - (a.event.builderFit ?? 0) ||
        a.nextDate.localeCompare(b.nextDate),
    );
  const posted = ranked
    .filter(({ event }) => isPostedEventId(event.id))
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate))
    .slice(0, MOST_POSTED);
  return [
    ...ranked.filter(({ event }) => !isPostedEventId(event.id)).slice(0, MOST),
    ...posted,
  ].map(({ event, nextDate, served }) => ({
    id: event.id,
    name: event.name,
    host: event.host,
    date: nextDate,
    href: `/events/${event.id}`,
    image: event.imagePath ?? null,
    place: event.venue || null,
    serves: served >= 0 ? (patterns[served]?.want ?? null) : null,
  }));
}
