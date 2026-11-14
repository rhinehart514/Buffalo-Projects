// People and Calls as lists people already know how to read: a contacts list
// grouped by what is waiting, and an agenda grouped by day. Pure: everything
// comes from the TableModel. Nothing is inferred; a row is in a group because
// a record says so.

import type { CallRow, PersonModel } from "./tableModel";

/** "Thu, Nov 19": an event's day, said the way a calendar says it. */
export const DAY = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});

/** What a call is, when it has no day to show. */
export const KIND_WORD: Record<CallRow["kind"], string> = {
  job: "Role",
  event: "Event",
  rule: "Way in",
};

export type PeopleGroupKey = "yours" | "opened" | "rest";

export interface PeopleGroup {
  readonly key: PeopleGroupKey;
  readonly title: string;
  readonly people: readonly PersonModel[];
}

const PEOPLE_TITLES: Record<PeopleGroupKey, string> = {
  yours: "Waiting on you",
  opened: "Opened your work",
  rest: "Everyone else",
};

/**
 * Everyone, in the order a person acts on them: whoever is waiting on an
 * answer, then whoever opened something, then the rest. Empty groups are
 * left out; within a group the order People already gave is kept.
 */
export function peopleGroups(people: readonly PersonModel[]): PeopleGroup[] {
  const keyOf = (person: PersonModel): PeopleGroupKey =>
    person.question
      ? "yours"
      : person.opensTotal > 0 || person.unseen.length > 0
        ? "opened"
        : "rest";
  return (["yours", "opened", "rest"] as const)
    .map((key) => ({
      key,
      title: PEOPLE_TITLES[key],
      people: people.filter((person) => keyOf(person) === key),
    }))
    .filter((group) => group.people.length > 0);
}

/** What sits at the end of a person's row: the one word worth scanning for. */
export function personStatus(person: PersonModel): {
  readonly word: string;
  readonly tone?: "yours" | "new" | undefined;
} {
  if (person.question) {
    return { word: "Yours to answer", tone: "yours" };
  }
  if (person.unseen.length > 0) {
    return { word: "New", tone: "new" };
  }
  if (person.lastOpen) {
    return {
      word: `${person.opensTotal} ${person.opensTotal === 1 ? "open" : "opens"} · ${person.lastOpen}`,
    };
  }
  if (person.projects.length > 0) {
    return { word: "Not opened yet" };
  }
  return { word: person.lines[0]?.state?.word ?? "" };
}

export interface AgendaDay {
  /** YYYY-MM-DD, in Buffalo. */
  readonly day: string;
  readonly calls: readonly CallRow[];
}

export interface Agenda {
  /** Events from today on, a group per day, soonest first. */
  readonly upcoming: readonly AgendaDay[];
  /** Roles matched to a project. */
  readonly roles: readonly CallRow[];
  /** Ways to sell to a public buyer, in the order that serves the person. */
  readonly waysIn: readonly CallRow[];
  /** Events whose day has passed, newest first. */
  readonly past: readonly CallRow[];
}

/** Today's date in Buffalo, as YYYY-MM-DD. */
export function buffaloDay(nowMs: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
  }).format(new Date(nowMs));
}

/**
 * Calls as an agenda: what is coming up by day, then roles and ways in, then
 * what already happened. An event without a day is kept with what is coming,
 * after the dated ones.
 */
export function agenda(calls: readonly CallRow[], nowMs: number): Agenda {
  const today = buffaloDay(nowMs);
  const events = calls.filter((call) => call.kind === "event");
  const ahead = events
    .filter((call) => !call.closes || call.closes >= today)
    .map((call, index) => ({ call, index }))
    .sort(
      (a, b) =>
        (a.call.closes ?? "9999").localeCompare(b.call.closes ?? "9999") ||
        a.index - b.index,
    )
    .map(({ call }) => call);
  const upcoming: AgendaDay[] = [];
  for (const call of ahead) {
    const day = call.closes ?? "";
    const last = upcoming.at(-1);
    if (last && last.day === day) {
      upcoming[upcoming.length - 1] = { day, calls: [...last.calls, call] };
    } else {
      upcoming.push({ day, calls: [call] });
    }
  }
  return {
    upcoming,
    roles: calls.filter((call) => call.kind === "job"),
    waysIn: calls.filter((call) => call.kind === "rule"),
    past: events
      .filter((call) => call.closes && call.closes < today)
      .sort((a, b) => (b.closes ?? "").localeCompare(a.closes ?? "")),
  };
}

/** "Today", "Tomorrow", or the weekday, for the head of an agenda day. */
export function dayWord(day: string, nowMs: number): string {
  const today = buffaloDay(nowMs);
  const tomorrow = buffaloDay(nowMs + 86_400_000);
  if (day === today) {
    return "Today";
  }
  if (day === tomorrow) {
    return "Tomorrow";
  }
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    timeZone: "UTC",
  }).format(new Date(`${day}T12:00:00Z`));
}
