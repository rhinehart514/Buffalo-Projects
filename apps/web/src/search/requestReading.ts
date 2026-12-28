// Reads the time and event-topic words of a plain request as filters. Shared
// by find_what_matters and /api/map/search, so both mean the same dates.

import type { PublicMapItem, PublicMapLayer } from "./types";

import { EVENT_TOPIC_WORDS, topicsNamedIn } from "@/events/topicWords";
import {
  asksForOpenings,
  EVENT_NOUNS,
  EVENT_WORDS,
} from "@/intent/requestWords";
import { readTime, type RequestWindow } from "@/intent/when";

/** "where can I meet other founders" asks for events without saying so. */
const MEET_WORDS = /\b(?:meet|meeting up|network with|hang ?out)\b/u;
/** The words around such a request, none of which an event must contain. */
const ASKING_WORDS =
  /\b(?:where|what's|whats|what|who|which|how|can|could|do|is|are|there|i|we|my|me|to|go|going|attend|find|show|see|any|some|other|new|local|good|best|people|folks|meet|meeting up|network with|hang ?out|with|upcoming|about|for)\b/gu;
/**
 * Words with a topic that still name something narrower. They stay required,
 * so a request for a hackathon is not answered with any tech event as if it
 * were one; when none is listed, `easier` offers the topic and says so.
 */
const NARROW_WORDS = /\b(?:hackathons?|pitch|makerspace|open mics?)\b/gu;
const REGION_WORDS =
  /\b(?:in|near|around|across)?\s*(?:buffalo|wny|western new york|erie county)\b/gu;

export interface ParsedRequest {
  /** What is left for the term search once time and topic words are read. */
  readonly query: string;
  readonly window: RequestWindow | null;
  readonly topics: readonly string[];
  readonly eventsOnly: boolean;
  /** "startup or tech": an event in one topic is enough. */
  readonly anyTopic: boolean;
}

/**
 * Reads time words as a date window and, for an events request, topic words
 * as /events/topic filters. "tech meetups this week" was a required term
 * "week" and the location "buffalo this week" before (12/10 protocol journey).
 */
export function parseRequest(
  request: string,
  kinds: readonly PublicMapLayer[] | undefined,
  today: string,
): ParsedRequest {
  const { window, rest } = readTime(request, today);
  return readTopics(rest, window, kinds, request);
}

/**
 * The topic half of `parseRequest`: `text` is what `readTime` left. `read`
 * narrows which topics become filters; the rest stay search words.
 */
export function readTopics(
  text: string,
  window: RequestWindow | null,
  kinds: readonly PublicMapLayer[] | undefined,
  request: string,
  read: (topic: string) => boolean = () => true,
): ParsedRequest {
  let rest = text;
  const asksForEvents = EVENT_WORDS.test(rest) || MEET_WORDS.test(rest);
  const eventsOnly = kinds
    ? kinds.length === 1 && kinds[0] === "event"
    : !asksForOpenings(rest) && (asksForEvents || window !== null);
  const topics = eventsOnly ? topicsNamedIn(rest).filter(read) : [];
  const anyTopic = topics.length > 1 && /\b(?:or|and)\b|[,/&]/u.test(rest);
  const narrow = topics.length ? (rest.match(NARROW_WORDS) ?? []) : [];
  if (topics.length) {
    for (const [pattern, topic] of EVENT_TOPIC_WORDS) {
      if (read(topic)) {
        rest = rest.replace(new RegExp(pattern.source, "gu"), " ");
      }
    }
    // "startup or maker events": the joining word is not a term to require.
    rest = rest.replace(/\b(?:or|and)\b|[,/&]/gu, " ");
  }
  if (eventsOnly) {
    rest = rest
      .replace(EVENT_NOUNS, " ")
      .replace(REGION_WORDS, " ")
      .replace(ASKING_WORDS, " ")
      .replace(/[?!.]+(?=\s|$)/gu, " ");
  }
  rest = [...narrow, rest].join(" ").replace(/\s+/gu, " ").trim();
  const query = eventsOnly ? `events ${rest}`.trim() : rest || request.trim();
  return { query, window, topics, eventsOnly, anyTopic };
}

/** Whether an event is in the window and filed under the topics asked for. */
export function eventFits(
  item: PublicMapItem,
  { window, topics, anyTopic }: Omit<ParsedRequest, "query" | "eventsOnly">,
): boolean {
  if (item.kind !== "event") {
    return true;
  }
  if (window) {
    // A series is in the window when any of its dates is, not only its next.
    const dates = item.occurrenceDates ?? (item.date ? [item.date] : []);
    if (!dates.some((date) => date >= window.from && date <= window.to)) {
      return false;
    }
  }
  const filed = (topic: string) => item.topics?.includes(topic) ?? false;
  if (!anyTopic) {
    return topics.every(filed);
  }
  // "free startup or tech events": free holds for all of them.
  const subjects = topics.filter((topic) => topic !== "free");
  return (
    (!topics.includes("free") || filed("free")) &&
    (subjects.length === 0 || subjects.some(filed))
  );
}
