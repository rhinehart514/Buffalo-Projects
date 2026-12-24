import "server-only";

import { eventTimePresentation } from "./eventPresentation";
import { buildLocalSearchIntent } from "./publicSearch";
import {
  followUpChain,
  NO_JEV,
  RELAXATION_LIMIT,
  searchPublicMap,
  type PublicMapSearch,
  type PublicSearchJev,
} from "./publicSearchJev";
import {
  eventFits,
  readNextWeekend,
  readTime,
  readTopics,
  type ParsedRequest,
  type RequestWindow,
} from "./requestReading";
import type {
  PublicSearchCriterion,
  PublicSearchResponse,
} from "./searchContract";
import type { PublicMapItem, PublicMapLayer } from "./types";

import { todayIso } from "@/time/buffaloDate";

// /api/map/search reads time words and event topics as filters before the
// ranker sees the request, with the same rules find_what_matters uses.

interface TimedRequest {
  parsed: ParsedRequest;
  /** The request joined earlier turns, so the search needs no history. */
  standalone: boolean;
}

/** Words that tie a follow-up to the turn before; its own words remain. */
const FOLLOW_UP_WORDS =
  /^\s*(?:and|but|what about|how about|only|instead)\b|\b(?:ones|those|them)\b/giu;
const DATED_DAY =
  /\b(?:this|next|on)\s+(?:weekend|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/giu;
const BARE_DAY = /\b(?:weekend|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/iu;
const JOB_WORDS =
  /\b(?:jobs?|roles?|hiring|careers? at|positions?|openings?|shifts?|apprentices?|apprenticeships?|(?<!after )work)\b/iu;
const EVENT_WORDS =
  /\b(?:events?|meetups?|workshops?|concerts?|festivals?|activities|things to do)\b/iu;
/** Someone hired to do a thing: "software engineer today" asks for the job. */
const ROLE_NAMES =
  /\b(?:accountants?|administrators?|aides?|analysts?|architects?|assemblers?|assistants?|associates?|attendants?|bartenders?|bookkeepers?|carpenters?|cashiers?|chefs?|cleaners?|clerks?|consultants?|cooks?|coordinators?|counselors?|custodians?|dentists?|designers?|developers?|directors?|dishwashers?|drivers?|electricians?|engineers?|hygienists?|instructors?|janitors?|laborers?|lawyers?|machinists?|managers?|mechanics?|nurses?|operators?|paralegals?|pharmacists?|plumbers?|programmers?|receptionists?|recruiters?|representatives?|salesperson|secretar(?:y|ies)|servers?|social workers?|specialists?|stockers?|supervisors?|teachers?|technicians?|tellers?|therapists?|welders?)\b/iu;
const PLACE_WORDS = /\b(?:places?|spaces?|venues?)\b/iu;

function isFree(topic: string): boolean {
  return topic === "free";
}

/** True when no event can answer, so time words set no window. */
function leavesOutEvents(search: PublicMapSearch, typed: string): boolean {
  if (
    !search.layers.includes("event") ||
    search.clarified?.resultType === "job"
  ) {
    return true;
  }
  const { employmentTypes, minimumAnnualPay, noDegree } =
    buildLocalSearchIntent(typed);
  return (
    !EVENT_WORDS.test(typed) &&
    (JOB_WORDS.test(typed) ||
      ROLE_NAMES.test(typed) ||
      employmentTypes.length > 0 ||
      minimumAnnualPay !== null ||
      noDegree)
  );
}

/** Null when the request names no time or event topic: search it as typed. */
function readTimedRequest(
  search: PublicMapSearch,
  items: readonly PublicMapItem[],
  today: string,
): TimedRequest | null {
  const chain = followUpChain(search.query, search.history);
  const turns = chain ?? [search.query];
  const typed = turns.join(" ");
  const noEvents = leavesOutEvents(search, typed);
  // A bare day in a job search is a shift: "weekend jobs", "Monday to Friday".
  if (noEvents && BARE_DAY.test(typed.replace(DATED_DAY, " "))) {
    return null;
  }
  const read = turns.map(
    (turn) => readNextWeekend(turn, today) ?? readTime(turn, today),
  );
  // The newest turn that names a time replaces the earlier ones.
  const window = read.reduce<RequestWindow | null>(
    (latest, turn) => turn.window ?? latest,
    null,
  );
  const text = read
    .map(({ rest }, index) =>
      index ? rest.replace(FOLLOW_UP_WORDS, " ") : rest,
    )
    .join(" ");
  if (noEvents) {
    // No posting is dated by these words, so they are only not search words.
    const query = text.replace(/\s+/gu, " ").trim();
    return window && query
      ? {
          parsed: {
            query,
            window: null,
            topics: [],
            eventsOnly: false,
            anyTopic: false,
          },
          standalone: chain !== null,
        }
      : null;
  }
  const kinds: readonly PublicMapLayer[] | undefined =
    search.clarified?.resultType === "event"
      ? ["event"]
      : search.layers.length === 1 || PLACE_WORDS.test(typed)
        ? search.layers
        : undefined;
  let parsed = readTopics(text, window, kinds, text);
  const filed = items.some(
    (item) =>
      item.kind === "event" &&
      eventFits(item, {
        window: null,
        topics: parsed.topics.filter((topic) => !isFree(topic)),
        anyTopic: parsed.anyTopic,
      }),
  );
  if (!filed) {
    // Nothing is filed under these topics together: match them as words.
    parsed = readTopics(text, window, kinds, text, isFree);
  }
  return parsed.window || parsed.topics.length
    ? { parsed, standalone: chain !== null }
    : null;
}

/** A series dated outside the window shows its first date inside it. */
function datedIn(item: PublicMapItem, window: RequestWindow): PublicMapItem {
  const inside = (date: string) => date >= window.from && date <= window.to;
  const date = item.occurrenceDates?.find(inside);
  if (item.kind !== "event" || !date || (item.date && inside(item.date))) {
    return item;
  }
  // The published start time belongs to the next date, so it is not repeated.
  const { eventTiming: _nextDatesTiming, ...rest } = item;
  return { ...rest, date };
}

function capitalized(value: string): string {
  return value.replace(
    /^[a-z]|\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b/gu,
    (part) => part.charAt(0).toUpperCase() + part.slice(1),
  );
}

type TimeCriterion = PublicSearchCriterion & {
  id: "when" | "topic" | "free";
};

function timeCriteria({
  window,
  topics,
  anyTopic,
}: ParsedRequest): TimeCriterion[] {
  const subjects = topics.filter((topic) => !isFree(topic));
  const criteria: TimeCriterion[] = [];
  if (window) {
    criteria.push({
      id: "when",
      label: "When",
      value: capitalized(window.label),
      strength: "required",
    });
  }
  if (subjects.length) {
    criteria.push({
      id: "topic",
      label: "Topic",
      value: subjects
        .map((topic) => capitalized(topic.replaceAll("-", " ")))
        .join(anyTopic ? " or " : ", "),
      strength: "required",
    });
  }
  if (topics.some(isFree)) {
    criteria.push({
      id: "free",
      label: "Price",
      value: "Free",
      strength: "required",
    });
  }
  return criteria;
}

function without(
  parsed: ParsedRequest,
  removed: ReadonlySet<string>,
): ParsedRequest {
  return {
    ...parsed,
    window: removed.has("when") ? null : parsed.window,
    topics: parsed.topics.filter(
      (topic) => !removed.has(isFree(topic) ? "free" : "topic"),
    ),
  };
}

function freeNote(found: boolean, unstated: number): string {
  const kept =
    "Only events whose organizer says they are free. Others may be free without saying so.";
  if (found || !unstated) {
    return kept;
  }
  return `No matching event says it is free. ${unstated.toLocaleString("en-US")} ${unstated === 1 ? "other does" : "others do"} not say so; the organizer's page has the price.`;
}

/**
 * Answers a map search with its time words as a date window and its topic
 * words as event topics. Events outside the window are left out; when that
 * leaves nothing, `relaxations` count what each of those filters hides.
 */
export async function searchPublicMapInTime(
  search: PublicMapSearch,
  items: readonly PublicMapItem[],
  jev: PublicSearchJev,
  now: Date = new Date(),
): Promise<PublicSearchResponse> {
  const read = readTimedRequest(search, items, todayIso(now));
  if (!read) {
    return searchPublicMap(search, items, jev, now);
  }
  const removed = new Set<string>(search.removed ?? []);
  const asked = without(read.parsed, removed);
  const run = (parsed: ParsedRequest, access: PublicSearchJev, limit: number) =>
    searchPublicMap(
      {
        ...search,
        query: parsed.query.slice(0, 240),
        history: read.standalone ? [] : search.history,
        layers:
          parsed.eventsOnly && !removed.has("type") ? ["event"] : search.layers,
        limit,
      },
      items.flatMap((item) => {
        const { window } = parsed;
        if (!eventFits(item, parsed)) {
          return [];
        }
        if (!window) {
          return [item];
        }
        return eventTimePresentation(item, now)?.state === "earlier"
          ? []
          : [datedIn(item, window)];
      }),
      access,
      now,
    );

  const response = await run(asked, jev, search.limit);
  const criteria = timeCriteria(asked);
  const found = response.results.length > 0;
  const relaxations: PublicSearchResponse["relaxations"] = [];
  if (!found) {
    for (const { id, value } of criteria) {
      const easier = await run(
        without(asked, new Set([id])),
        NO_JEV,
        RELAXATION_LIMIT,
      );
      if (easier.results.length) {
        relaxations.push({ id, label: value, count: easier.results.length });
      }
    }
  }
  const { window, topics } = asked;
  const free = topics.some(isFree)
    ? freeNote(
        found,
        relaxations.find((relaxation) => relaxation.id === "free")?.count ?? 0,
      )
    : null;
  const answer: PublicSearchResponse = {
    ...response,
    query: search.query,
    layers: search.layers,
    interpretation: [
      // The person's own words, not the shorter request the ranker was given.
      response.interpretation.replace(
        `“${asked.query.slice(0, 240)}”`,
        `“${search.query}”`,
      ),
      ...criteria.map(({ id, value }) =>
        id === "when" && window
          ? `${value} (${window.from} to ${window.to})`
          : value,
      ),
    ].join("; "),
    criteria: [...response.criteria, ...criteria],
    filters: {
      ...response.filters,
      words: [...new Set([...response.filters.words, ...topics])],
    },
    relaxations: [...relaxations, ...response.relaxations],
  };
  if (window) {
    answer.when = window;
  }
  if (free) {
    answer.free = free;
  }
  return answer;
}
