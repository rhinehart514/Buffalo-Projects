// How a call reads in a short list: its day, the way a calendar says it, or
// what it is when it has no day.

import type { CallRow } from "./tableModel";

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
