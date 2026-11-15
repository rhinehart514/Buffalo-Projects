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

/** Today's date in Buffalo, as YYYY-MM-DD. */
export function buffaloDay(nowMs: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
  }).format(new Date(nowMs));
}
