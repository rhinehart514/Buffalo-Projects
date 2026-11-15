// This week: the home. Seven days from today with what lands on each, then
// the work that isn't on a day. Pure: everything comes from the TableModel;
// a thing is on a day because its record says that day.

import { buffaloDay } from "./listsModel";
import type {
  CallRow,
  PersonModel,
  ProjectRow,
  TableModel,
} from "./tableModel";

export const WEEK_DAYS = 7;

export interface WeekDay {
  /** YYYY-MM-DD in Buffalo. */
  readonly day: string;
  readonly today: boolean;
  /** Events on this day, the ones you're going to first. */
  readonly events: readonly CallRow[];
}

export interface Week {
  readonly days: readonly WeekDay[];
  /** Questions and moves waiting on the person: they sit on today. */
  readonly yours: readonly {
    readonly id: string;
    readonly title: string;
    readonly sub: string;
    readonly href: string;
  }[];
  readonly projects: readonly ProjectRow[];
  /** People who were sent something and haven't asked: their move. */
  readonly waiting: readonly PersonModel[];
  /** Events in the week, and how many of them the person is going to. */
  readonly eventCount: number;
  readonly goingCount: number;
  /** The next events after the seven days, soonest first. */
  readonly later: readonly CallRow[];
  /** One unbroken run of days from today through the last event ahead
   * (two weeks at least, six at most): the week and what's later, as one. */
  readonly band: readonly WeekDay[];
}

/** The fewest and the most days the band runs. */
export const BAND_MIN = 14;
export const BAND_MAX = 42;

/** How many events past the week are worth listing under it. */
export const LATER_SHOWN = 6;

/** The seven days from today, as YYYY-MM-DD. */
export function daysFrom(today: string, count = WEEK_DAYS): string[] {
  const start = Date.parse(`${today}T12:00:00Z`);
  return Array.from({ length: count }, (_, index) =>
    new Date(start + index * 86_400_000).toISOString().slice(0, 10),
  );
}

export function composeWeek(model: TableModel): Week {
  const today = buffaloDay(model.nowMs);
  const days = daysFrom(today).map(
    (day): WeekDay => ({
      day,
      today: day === today,
      events: model.calls
        .filter((call) => call.kind === "event" && call.closes === day)
        .sort((a, b) => Number(Boolean(b.going)) - Number(Boolean(a.going))),
    }),
  );
  const yours = [
    ...model.people
      .filter((person) => person.question)
      .map((person) => ({
        id: `q-${person.id}`,
        title: person.question?.question ?? `${person.name} asked you`,
        sub: person.name,
        href: `/app?view=people&person=${encodeURIComponent(person.id)}`,
      })),
    ...model.rows
      .filter((row) => row.needsYou && !row.next.question && row.projectId)
      .map((row) => ({
        id: `n-${row.id}`,
        title: row.next.text,
        sub: row.name,
        href: row.next.href ?? "/app?view=projects",
      })),
  ];
  const events = days.flatMap((day) => day.events);
  const lastEvent = model.calls
    .filter((call) => call.kind === "event" && call.closes !== undefined)
    .map((call) => call.closes ?? "")
    .filter((day) => day >= today)
    .sort()
    .at(-1);
  const reach = lastEvent
    ? Math.round(
        (Date.parse(`${lastEvent}T12:00:00Z`) -
          Date.parse(`${today}T12:00:00Z`)) /
          86_400_000,
      ) + 1
    : 0;
  const band = daysFrom(
    today,
    Math.min(BAND_MAX, Math.max(BAND_MIN, reach)),
  ).map(
    (day): WeekDay => ({
      day,
      today: day === today,
      events: model.calls
        .filter((call) => call.kind === "event" && call.closes === day)
        .sort((a, b) => Number(Boolean(b.going)) - Number(Boolean(a.going))),
    }),
  );
  return {
    days,
    yours,
    projects: model.rows.filter((row) => row.projectId),
    waiting: model.people.filter(
      (person) => !person.question && person.projects.length > 0,
    ),
    eventCount: events.length,
    goingCount: events.filter((call) => call.going).length,
    later: model.calls
      .filter(
        (call) =>
          call.kind === "event" &&
          call.closes !== undefined &&
          call.closes > (days.at(-1)?.day ?? today),
      )
      .sort((a, b) => (a.closes ?? "").localeCompare(b.closes ?? ""))
      .slice(0, LATER_SHOWN),
    band,
  };
}
