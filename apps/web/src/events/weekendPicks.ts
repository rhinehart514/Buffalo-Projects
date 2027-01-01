import type { DatedEvent } from "./datedEvents";
import { eventStartMinutes, eventTimeLabel } from "./eventLabels";
import { isRestrictedEvent } from "./eventStructuredData";
import { weekendEvents, weekendRange } from "./hubPages";
import type { PublishedEvent } from "./schema";
import { eventTopicsFor } from "./topics";
import { venueName } from "./venuePages";

import { localWallMinutes, todayIso } from "@/time/buffaloDate";

/**
 * The few things worth leaving the house for this weekend, chosen by rule from
 * everything posted. /events has all of it; this leaves out most of it.
 *
 * In: a stated start time, open to the public. One listing per name, so a
 * show two calendars list, or one with two showings, appears once. One-off
 * events come before ones that repeat, and a day has one thing from each place and
 * one from the libraries, whose branches post most of what there is.
 */
export const WEEKEND_PATH = "/weekend";

const PICKS_A_DAY = 5;
/** One-off and described, or the kind of thing people go out for. */
const WORTH_A_TRIP = 2;
/** Posted on a calendar, but not somewhere to go. */
const NOT_AN_OUTING =
  /\b(?:call for|submissions?|deadline|applications? due|registration (?:opens|closes)|closed|hebrew school|aa)\b/iu;
const NO_PLACE_YET = /^(?:tbd|tba|to be (?:determined|announced))\b/iu;
/** UB's calendar starts a game's name with its own date and time. */
const DATED_NAME = /^\d{1,2}\/\d{1,2}\s+\d{1,2}:\d{2}\s*[AP]M\s+/iu;

const REPEATS = /\b(?:daily|weekly|monthly|club)\b/iu;
/** Ticket-desk and link words, which say nothing about the night itself. */
const BOILERPLATE =
  /\b(?:click here|tickets? here|available here|for (?:more )?(?:information|details)|issued id|accompanied by|trouble purchasing)\b/iu;
const ABOUT_LENGTH = 180;
/** A leftover word or two says less than nothing. */
const SHORTEST_ABOUT = 25;

/**
 * The organizer's own first sentences about it, or null when what they wrote
 * is a link, a door policy, or its name and date again. Never reworded.
 */
export function aboutPick(
  description: string | null | undefined,
  name: string,
): string | null {
  const sentences = (description ?? "")
    // Half a tag left by the source's own markup.
    .replace(/^\s*[a-z]\w{0,5}>\s*/u, "")
    .replace(/^\s*about this event\b[\s:]*/iu, "")
    // "Bills vs. Dolphins" and "Dr. King" are not two sentences.
    .split(
      /(?<=[.!?])(?<!\b(?:[Vv]s|Dr|Mr|Mrs|Ms|St|[Ff]eat|[Ff]t)\.)\s+(?=[A-Z0-9“"'])/u,
    )
    .map((sentence) => sentence.trim())
    .filter(
      (sentence) =>
        /[.!?]["”]?$/u.test(sentence) &&
        !BOILERPLATE.test(sentence) &&
        !nameKey(sentence).includes(nameKey(name)),
    );
  let about = "";
  for (const sentence of sentences) {
    const longer = about ? `${about} ${sentence}` : sentence;
    if (longer.length > ABOUT_LENGTH) {
      break;
    }
    about = longer;
  }
  return about.length < SHORTEST_ABOUT ? null : about;
}

/** Fewer than this and the page isn't a guide, so search engines skip it. */
export const MIN_WEEKEND_PICKS = 4;

/** Kinds people plan a weekend around, over a branch library's regular hour. */
const NIGHT_OUT = new Set(["music", "arts-culture", "sports", "food-drink"]);

export interface WeekendShowing {
  readonly date: string;
  /** "7:00 PM", or "7:00 PM to 9:00 PM" when the organizer says when it ends. */
  readonly time: string;
}

export interface WeekendPick {
  readonly name: string;
  /** The listing the row opens. */
  readonly event: PublishedEvent;
  readonly date: string;
  readonly showings: readonly WeekendShowing[];
  readonly venue: string | null;
}

export interface WeekendPicks {
  readonly days: readonly {
    readonly date: string;
    readonly picks: readonly WeekendPick[];
  }[];
  readonly count: number;
  /** Everything posted for the same days, the chosen ones included. */
  readonly posted: number;
}

/** "Mersiv – New Years Day" and "Mersiv- New Years Day" are one show. */
function nameKey(name: string): string {
  return name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, " ")
    .trim();
}

interface Candidate extends WeekendPick {
  readonly score: number;
  readonly library: boolean;
}

function score(event: PublishedEvent, timesPosted: number): number {
  const topics = eventTopicsFor(event).map(({ slug }) => String(slug));
  return (
    (timesPosted <= 1 ? 2 : timesPosted <= 3 ? 1 : 0) +
    (topics.some((topic) => NIGHT_OUT.has(topic)) ? 2 : 0) +
    (event.description ? 1 : 0) -
    (topics.includes("library") ? 2 : 0) -
    (event.isRecurring || REPEATS.test(event.name) ? 2 : 0)
  );
}

function candidates(
  events: readonly PublishedEvent[],
  dated: readonly DatedEvent[],
): Candidate[] {
  const daysPosted = new Map<string, Set<string>>();
  for (const event of events) {
    const key = nameKey(event.name);
    const days = daysPosted.get(key) ?? new Set();
    for (const date of event.occurrenceDates) {
      days.add(date);
    }
    daysPosted.set(key, days);
  }
  const groups = new Map<string, DatedEvent[]>();
  for (const row of dated) {
    // Midnight is how a calendar says it has no time.
    if (
      !eventStartMinutes(row.event.dateOrCadence, row.date) ||
      NOT_AN_OUTING.test(row.event.name) ||
      NO_PLACE_YET.test(row.event.venue.trim()) ||
      isRestrictedEvent(row.event)
    ) {
      continue;
    }
    const key = nameKey(row.event.name);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups].flatMap(([key, rows]) => {
    const first = rows[0];
    if (!first) {
      return [];
    }
    // The fullest listing speaks for a show more than one calendar posted.
    const best =
      rows
        .filter(({ date }) => date === first.date)
        .sort(
          (a, b) =>
            (b.event.description ?? "").length -
            (a.event.description ?? "").length,
        )[0] ?? first;
    const starts = new Map<string, WeekendShowing & { minutes: number }>();
    // Another calendar's time for the same show is a second opinion, not a
    // second showing.
    for (const { event, date } of rows.filter(
      (row) => row.event.organization.id === best.event.organization.id,
    )) {
      const minutes = eventStartMinutes(event.dateOrCadence, date);
      const time = eventTimeLabel(event.dateOrCadence, date);
      if (minutes !== null && time) {
        starts.set(`${date} ${minutes}`, { date, time, minutes });
      }
    }
    return [
      {
        name: best.event.name.replace(DATED_NAME, ""),
        event: best.event,
        date: first.date,
        showings: [...starts.values()]
          .sort((a, b) => a.date.localeCompare(b.date) || a.minutes - b.minutes)
          .map(({ date, time }) => ({ date, time })),
        venue: best.event.venue.trim() ? venueName(best.event.venue) : null,
        library: eventTopicsFor(best.event).some(
          ({ slug }) => slug === "library",
        ),
        score: score(best.event, daysPosted.get(key)?.size ?? 1),
      },
    ];
  });
}

/** Every day this weekend each event runs: a show on both nights is two rows. */
function weekendShowings(
  events: readonly PublishedEvent[],
  today: string,
): DatedEvent[] {
  const { sunday } = weekendRange(today);
  return weekendEvents(events, today)
    .flatMap(({ event, date }) =>
      [
        date,
        ...event.occurrenceDates.filter((day) => day > date && day <= sunday),
      ].map((day) => ({ event, date: day })),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** What's still to come: an hour that has passed today is left out. */
export function weekendPicksNow(
  events: readonly PublishedEvent[],
  today: string,
): WeekendPicks {
  const now = new Date();
  return weekendPicks(
    events,
    today,
    todayIso(now) === today ? localWallMinutes(now) : 0,
  );
}

export function weekendPicks(
  events: readonly PublishedEvent[],
  today: string,
  /** Minutes into today, to leave out what has already started. */
  nowMinutes = 0,
): WeekendPicks {
  const dated = weekendShowings(events, today).filter(
    ({ event, date }) =>
      date !== today ||
      (eventStartMinutes(event.dateOrCadence, date) ?? Infinity) >= nowMinutes,
  );
  const ranked = candidates(events, dated).sort(
    (a, b) =>
      b.score - a.score ||
      a.event.name.localeCompare(b.event.name) ||
      a.event.id.localeCompare(b.event.id),
  );
  const days = [...new Set(ranked.map(({ date }) => date))].sort();
  const chosen = days.flatMap((date) => {
    const places: string[] = [];
    const picks: Candidate[] = [];
    for (const pick of ranked) {
      const place = pick.library
        ? "library"
        : nameKey(pick.venue ?? pick.event.host);
      if (
        pick.date !== date ||
        pick.score < WORTH_A_TRIP ||
        picks.length >= PICKS_A_DAY ||
        // "Shea's Buffalo" and "Shea's Buffalo Theatre" are one place.
        places.some(
          (taken) => taken.startsWith(place) || place.startsWith(taken),
        )
      ) {
        continue;
      }
      places.push(place);
      picks.push(pick);
    }
    if (picks.length === 0) {
      return [];
    }
    const inOrder = picks
      .sort(
        (a, b) =>
          (eventStartMinutes(a.event.dateOrCadence, date) ?? 0) -
          (eventStartMinutes(b.event.dateOrCadence, date) ?? 0),
      )
      .map(({ name, event, showings, venue }) => ({
        name,
        event,
        date,
        showings,
        venue,
      }));
    return [{ date, picks: inOrder }];
  });
  return {
    days: chosen,
    count: chosen.reduce((sum, day) => sum + day.picks.length, 0),
    posted: new Set(dated.map(({ event }) => event.id)).size,
  };
}
