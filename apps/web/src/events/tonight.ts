import { type LocalEventTiming } from "./eventTiming";
import { calendarOccurrenceTiming } from "./occurrence";
import { eventPath, eventUpcomingDate } from "./publicIndex";
import type { PublishedEvent } from "./schema";

/** "Tonight" starts at 5 pm Buffalo time. */
export const EVENING_START_MINUTES = 17 * 60;
const MAX_LISTED = 20;

export interface TonightEvent {
  id: string;
  name: string;
  host: string;
  venue: string;
  detailPath: string;
  date: string;
  /** Minutes after midnight in Buffalo; null when the listing gives no time. */
  startMinutes: number | null;
}

export type TonightSelection =
  | { kind: "tonight"; date: string; events: TonightEvent[] }
  | { kind: "next"; date: string; events: TonightEvent[] }
  | { kind: "none" };

interface Candidate {
  event: TonightEvent;
  timing: LocalEventTiming;
}

function candidates(
  events: readonly PublishedEvent[],
  today: string,
): Candidate[] {
  return events.flatMap((event) => {
    const date = eventUpcomingDate(event, today);
    const timing = date ? calendarOccurrenceTiming(event, date) : null;
    // A multi-day event already under way started on an earlier date.
    if (!date || !timing || timing.startDate < today) {
      return [];
    }
    return [
      {
        timing,
        event: {
          id: event.id,
          name: event.name,
          host: event.organization.name,
          venue: event.place?.label ?? event.venue,
          detailPath: eventPath(event),
          date: timing.startDate,
          startMinutes: timing.startMinutes,
        },
      },
    ];
  });
}

const byStart = (left: Candidate, right: Candidate) =>
  left.timing.startDate.localeCompare(right.timing.startDate) ||
  (left.timing.startMinutes ?? -1) - (right.timing.startMinutes ?? -1) ||
  left.event.name.localeCompare(right.event.name);

/**
 * Tonight's events: those starting at 5 pm or later today in Buffalo that
 * have not ended. With none, the events on the next day that has any, counting
 * the rest of today. Untimed events never count as tonight, because nothing
 * says they are in the evening.
 */
export function selectTonight(
  events: readonly PublishedEvent[],
  today: string,
  nowMinutes: number,
): TonightSelection {
  const all = candidates(events, today).sort(byStart);
  const tonight = all.filter(
    ({ timing }) =>
      timing.startDate === today &&
      timing.startMinutes !== null &&
      timing.startMinutes >= EVENING_START_MINUTES &&
      (timing.endDate > today || (timing.endMinutes ?? 0) > nowMinutes),
  );
  if (tonight.length) {
    return {
      kind: "tonight",
      date: today,
      events: tonight.slice(0, MAX_LISTED).map(({ event }) => event),
    };
  }
  const upcoming = all.filter(
    ({ timing }) =>
      timing.startDate > today ||
      (timing.startMinutes !== null && timing.startMinutes > nowMinutes),
  );
  const next = upcoming[0]?.timing.startDate;
  return next
    ? {
        kind: "next",
        date: next,
        events: upcoming
          .filter(({ timing }) => timing.startDate === next)
          .slice(0, MAX_LISTED)
          .map(({ event }) => event),
      }
    : { kind: "none" };
}
