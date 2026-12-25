"use client";

import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import { searchText, WEEK_ONLY, type WeekOnly } from "@/events/weekShown";
import { WEEK_WHEN, type WeekWhen } from "@/events/weekView";

const URL_OPTIONS = { history: "replace", scroll: false } as const;

/** The pick, the filter, the days shown and the phone's day: in the address. */
export interface WeekState {
  readonly only: WeekOnly | null;
  readonly setOnly: (value: WeekOnly | null) => void;
  readonly when: WeekWhen | null;
  readonly setWhen: (value: WeekWhen | null) => void;
  readonly selected: string | null;
  readonly setSelected: (value: string | null) => void;
  readonly dayParam: string | null;
  readonly setDay: (value: string | null) => void;
  /** A search from the bar at the foot of the page (`?q=`). */
  readonly query: string | null;
  readonly clearQuery: () => void;
}

/** Before the address is read: the whole week, nothing picked. */
export const PLAIN_WEEK: WeekState = {
  only: null,
  setOnly: () => undefined,
  when: null,
  setWhen: () => undefined,
  selected: null,
  setSelected: () => undefined,
  dayParam: null,
  setDay: () => undefined,
  query: null,
  clearQuery: () => undefined,
};

export function useWeekState(): WeekState {
  const [only, setOnly] = useQueryState(
    "only",
    parseAsStringLiteral(WEEK_ONLY).withOptions(URL_OPTIONS),
  );
  const [when, setWhen] = useQueryState(
    "when",
    parseAsStringLiteral(WEEK_WHEN).withOptions(URL_OPTIONS),
  );
  const [selected, setSelected] = useQueryState(
    "e",
    parseAsString.withOptions(URL_OPTIONS),
  );
  const [dayParam, setDay] = useQueryState(
    "day",
    parseAsString.withOptions(URL_OPTIONS),
  );
  const [query, setQuery] = useQueryState(
    "q",
    parseAsString.withOptions(URL_OPTIONS),
  );
  return {
    only,
    setOnly: (value) => void setOnly(value),
    when,
    // Another span of days starts again on its first day.
    setWhen: (value) => {
      void setWhen(value);
      void setDay(null);
    },
    selected,
    setSelected: (value) => void setSelected(value),
    dayParam,
    setDay: (value) => void setDay(value),
    query: searchText(query),
    clearQuery: () => void setQuery(null),
  };
}
