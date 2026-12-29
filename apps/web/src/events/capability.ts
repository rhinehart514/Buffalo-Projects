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
      "Search upcoming events in Western New York, soonest first. For startup or tech events pass topic instead of searching word by word. With none, noMatch has the closest ones and which filter to drop.",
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
      "One event, by its id from search_events or its page URL. history adds what its host has listed over time and each recurring series, counted from dates we saw, never predicted.",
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
      "Where events are read from: each source's health, last check and event count, plus the calendar feeds.",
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
