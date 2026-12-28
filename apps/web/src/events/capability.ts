import { searchEventsMcpInputSchema } from "@buffalo/schema";

import {
  answerEvent,
  answerEventSources,
  getEventMcpInputSchema,
  getEventMcpOutputSchema,
  listEventSourcesMcpInputSchema,
  listEventSourcesMcpOutputSchema,
  searchAgentEvents,
  searchEventsMcpOutputSchema,
  type EventsReadOptions,
} from "./agentEvents";

import { defineCapability } from "@/kernel/contract";

/** Events as published now; a test hands in its own snapshot and past. */
export function eventsCapabilities(
  fixed: Omit<EventsReadOptions, "today"> = {},
) {
  const on = (today: string) => ({ ...fixed, today: () => today });
  const search = defineCapability({
    name: "search_events",
    title: "Search Buffalo and Western New York events",
    about:
      "Search the free Buffalo Projects index of upcoming, source-backed Western New York events by topic, words, date range, host, venue, or type. Pass venue (a /events/venue/{slug} slug, URL, or the place's name) for what's on at one place. For startup or tech events, pass topic instead of searching word by word. Returns events soonest first, or with none, noMatch: the closest ones and which filter to drop; get_event has one event in full, and with history true a host's past dates.",
    by: "Buffalo Projects",
    effect: "reads",
    path: "/events",
    input: searchEventsMcpInputSchema,
    output: searchEventsMcpOutputSchema,
    run: (input, { today }) => searchAgentEvents(input, on(today)),
  });
  const get = defineCapability({
    name: "get_event",
    title: "Get a Buffalo event",
    about:
      "Load one published event by an ID returned from search_events or a buffaloprojects.com/events/{id} URL. With history true, the answer also carries `history`: what the event's host has listed over time, past and upcoming date counts, the first date on record, and each recurring series, counted only from dates Buffalo Projects saw in the host's sources. Never a stated or predicted cadence. Pass host to read another host's record.",
    by: "Buffalo Projects",
    effect: "reads",
    path: "/events",
    input: getEventMcpInputSchema,
    output: getEventMcpOutputSchema,
    run: (input, { today }) => answerEvent(input, on(today)),
  });
  const sources = defineCapability({
    name: "list_event_sources",
    title: "List Buffalo Events sources",
    about:
      "List source health, check times, and published event counts for the current Events snapshot, a page at a time (50 by default; follow pagination.nextCursor), plus the calendar feeds and pages Buffalo Projects reads.",
    by: "Buffalo Projects",
    effect: "reads",
    path: "/events",
    input: listEventSourcesMcpInputSchema,
    output: listEventSourcesMcpOutputSchema,
    run: (input) => answerEventSources(input, fixed),
  });
  return { search, get, sources };
}

/** What there is to ask about events, on what is published now. */
export const events = eventsCapabilities();
