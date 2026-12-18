import "server-only";

import { cappedLimit } from "@buffalo/schema";
import { z } from "zod";

import { createPublicMapContext } from "./data";
import {
  publicSearchJev,
  searchPublicMap,
  type PublicSearchJev,
} from "./publicSearchJev";
import {
  ClarificationAnswersSchema,
  PublicMapLayerSchema,
  PublicSearchResponseSchema,
  type PublicSearchResult,
} from "./searchContract";
import type { PublicMapItem, PublicMapLayer } from "./types";

import { noun } from "@/lib/counted";
import { addDays, todayIso, weekStart } from "@/time/buffaloDate";

const SITE_URL = "https://buffaloprojects.com";

export const findWhatMattersInputSchema = z
  .object({
    request: z
      .string()
      .trim()
      .min(1)
      .max(240)
      .describe(
        "The job, event, or connected location the person wants to find in Buffalo or Western New York, in their own words.",
      ),
    kinds: z
      .array(PublicMapLayerSchema)
      .min(1)
      .max(3)
      .transform((kinds) => [...new Set(kinds)])
      .optional()
      .describe(
        "Optional result kinds when the person explicitly asks for jobs, events, or locations connected to those records. Buffalo Projects does not publish a standalone places directory.",
      ),
    clarified: ClarificationAnswersSchema.optional().describe(
      'Answers to an earlier clarification, keyed by its id, such as {"workMode": "remote"}. Each is applied as an explicit filter.',
    ),
    limit: cappedLimit(12, 6).describe(
      "Maximum number of organizations, events, and places: default 6, at most 12; a larger number returns 12.",
    ),
  })
  .strict();

/**
 * The public search response, with every path made an absolute URL on the
 * site, plus the boundaries an agent must respect.
 */
export const findWhatMattersOutputSchema = PublicSearchResponseSchema.omit({
  query: true,
  layers: true,
}).extend({
  request: z.string(),
  when: z
    .object({ from: z.string(), to: z.string(), label: z.string() })
    .nullable()
    .optional()
    .describe(
      'The Buffalo-local date window read from time words such as "this week", "tonight" or "this weekend"; events outside it are left out. Null when the request named no time.',
    ),
  topics: z
    .array(z.string())
    .optional()
    .describe(
      "Event topics read from the request, filed by the same rules as search_events topic; each event result is in every one.",
    ),
  boundaries: z.object({
    sourceOwnership: z.string(),
    freshness: z.string(),
    privacy: z.string(),
  }),
});

export type FindWhatMattersInput = z.input<typeof findWhatMattersInputSchema>;

/** A date window read from time words such as "this week" or "tonight". */
export interface RequestWindow {
  readonly from: string;
  readonly to: string;
  readonly label: string;
}

const SPAN_COUNTS = new Map([
  ["a", 1],
  ["one", 1],
  ["couple", 2],
  ["two", 2],
  ["few", 3],
  ["three", 3],
  ["four", 4],
  ["five", 5],
  ["six", 6],
  ["eight", 8],
]);
const SPAN_DAYS = new Map([
  ["day", 1],
  ["week", 7],
  ["month", 30],
]);

/**
 * "the next two weeks", "next 10 days", "the coming few weeks": a span that
 * starts today. Before this, "the next two weeks" was read as a place and
 * the search answered nothing (12/17, a first-time agent's run). "next week"
 * with no count is the calendar week after this one, below.
 */
const NEXT_SPAN =
  /\b(?:(?:in|over|within|for|during)\s+)?(?:the\s+)?(?:next|coming|upcoming)\s+(\d{1,2}|a|one|couple|two|few|three|four|five|six|eight)\s+(?:of\s+)?(day|week|month)s?\b/u;

function nextSpan(text: string, today: string): RequestWindow | null {
  const match = NEXT_SPAN.exec(text);
  const count = match?.[1];
  const unit = match?.[2];
  if (!match || !count || !unit) {
    return null;
  }
  const n = SPAN_COUNTS.get(count) ?? Number(count);
  const days = n * (SPAN_DAYS.get(unit) ?? 1);
  if (!Number.isInteger(days) || days < 1 || days > 366) {
    return null;
  }
  return {
    from: today,
    to: addDays(today, days),
    label: `the next ${count} ${noun(n, unit)}`,
  };
}

const TIME_PHRASES: ReadonlyArray<
  readonly [RegExp, string, (today: string) => { from: string; to: string }]
> = [
  [/\b(?:this\s+)?weekend\b/u, "this weekend", weekendOf],
  [
    /\bnext\s+week\b/u,
    "next week",
    (today) => {
      const start = addDays(weekStart(today), 7);
      return { from: start, to: addDays(start, 6) };
    },
  ],
  [
    /\b(?:this\s+week|this\s+coming\s+week|the\s+next\s+(?:7|seven)\s+days)\b/u,
    "this week",
    (today) => ({
      from: today,
      to: addDays(today, 6),
    }),
  ],
  [
    /\b(?:tonight|today|this\s+evening)\b/u,
    "today",
    (today) => ({
      from: today,
      to: today,
    }),
  ],
  [
    /\btomorrow(?:\s+night)?\b/u,
    "tomorrow",
    (today) => ({
      from: addDays(today, 1),
      to: addDays(today, 1),
    }),
  ],
  [
    /\bthis\s+month\b/u,
    "this month",
    (today) => {
      const [year = 0, month = 1] = today.split("-").map(Number);
      const next = new Date(Date.UTC(year, month, 1))
        .toISOString()
        .slice(0, 10);
      return { from: today, to: addDays(next, -1) };
    },
  ],
];

/** Saturday and Sunday of this weekend; Sunday alone on a Sunday. */
function weekendOf(today: string): { from: string; to: string } {
  const monday = weekStart(today);
  const saturday = addDays(monday, 5);
  return { from: today > saturday ? today : saturday, to: addDays(monday, 6) };
}

/**
 * Event topic words, filed under the same /events/topic/{slug} rules
 * search_events uses. Only words with one clear topic are here.
 */
const TOPIC_WORDS: ReadonlyArray<readonly [RegExp, string]> = [
  [
    /\b(?:tech|technology|ai|developers?|coding|software|hackathons?|programming)\b/u,
    "tech",
  ],
  [
    /\b(?:startups?|founders?|entrepreneurs?|entrepreneurship|pitch)\b/u,
    "startups",
  ],
  [/\b(?:networking|mixers?)\b/u, "networking"],
  [/\b(?:workshops?|classes)\b/u, "workshops"],
  [/\b(?:maker|makers|makerspace)\b/u, "maker"],
  [/\b(?:careers?|job fairs?|career fairs?)\b/u, "careers"],
  [/\b(?:small business|small businesses)\b/u, "small-business"],
  [/\b(?:music|concerts?|live music)\b/u, "music"],
  [/\b(?:arts?|culture|cultural)\b/u, "arts-culture"],
  [/\b(?:family|kids|children)\b/u, "family"],
  [/\b(?:festivals?|fairs?)\b/u, "festivals"],
  [/\b(?:food|drinks?)\b/u, "food-drink"],
  [/\b(?:sports|outdoors?)\b/u, "sports"],
  [/\b(?:talks?|lectures?)\b/u, "talks"],
  [/\b(?:library|libraries)\b/u, "library"],
  [/\bfree\b/u, "free"],
];

/** Words that ask for events in general, not a topic or a required term. */
const EVENT_NOUNS =
  /\b(?:events?|meetups?|meet-ups?|happenings?|things to do|stuff to do|going on|happening)\b/gu;
const JOB_WORDS =
  /\b(?:jobs?|roles?|hiring|careers? at|positions?|openings?)\b/u;
const REGION_WORDS =
  /\b(?:in|near|around|across)?\s*(?:buffalo|wny|western new york|erie county)\b/gu;

export interface ParsedRequest {
  /** What is left for the term search once time and topic words are read. */
  readonly query: string;
  readonly window: RequestWindow | null;
  readonly topics: readonly string[];
  readonly eventsOnly: boolean;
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
  let rest = ` ${request.toLocaleLowerCase()} `;
  let window: RequestWindow | null = nextSpan(rest, today);
  rest = rest.replace(NEXT_SPAN, " ");
  for (const [pattern, label, range] of TIME_PHRASES) {
    if (pattern.test(rest)) {
      window ??= { ...range(today), label };
      rest = rest.replace(pattern, " ");
    }
  }
  rest = rest.replace(/\b(?:on|for|during|happening)\s+$/u, " ");
  const asksForEvents = EVENT_NOUNS.test(rest);
  EVENT_NOUNS.lastIndex = 0;
  const eventsOnly = kinds
    ? kinds.length === 1 && kinds[0] === "event"
    : !JOB_WORDS.test(rest) && (asksForEvents || window !== null);
  const topics = eventsOnly
    ? TOPIC_WORDS.flatMap(([pattern, slug]) =>
        pattern.test(rest) ? [slug] : [],
      )
    : [];
  if (topics.length) {
    for (const [pattern] of TOPIC_WORDS) {
      rest = rest.replace(new RegExp(pattern.source, "gu"), " ");
    }
    // "startup or maker events": the joining word is not a term to require.
    rest = rest.replace(/\b(?:or|and)\b/gu, " ");
  }
  if (eventsOnly) {
    rest = rest.replace(EVENT_NOUNS, " ").replace(REGION_WORDS, " ");
  }
  rest = rest.replace(/\s+/gu, " ").trim();
  const query = eventsOnly ? `events ${rest}`.trim() : rest || request.trim();
  return { query, window, topics, eventsOnly };
}

function eventFits(
  item: PublicMapItem,
  window: RequestWindow | null,
  topics: readonly string[],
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
  return topics.every((topic) => item.topics?.includes(topic) ?? false);
}
export type FindWhatMattersOutput = z.infer<typeof findWhatMattersOutputSchema>;

export interface FindWhatMattersDependencies {
  getItems?: () => readonly PublicMapItem[];
  jev?: PublicSearchJev;
  siteUrl?: string;
  /** Today in Buffalo; tests pin it. */
  today?: () => string;
}

function absoluteUrl(value: string | null, siteUrl: string): string | null {
  if (!value) {
    return null;
  }
  try {
    return new URL(value, siteUrl).toString();
  } catch {
    return null;
  }
}

function withAbsoluteUrls(
  result: PublicSearchResult,
  siteUrl: string,
): PublicSearchResult {
  if (result.kind !== "organization") {
    return { ...result, detailPath: absoluteUrl(result.detailPath, siteUrl) };
  }
  return {
    ...result,
    path: absoluteUrl(result.path, siteUrl),
    postings: result.postings.map((posting) => ({
      ...posting,
      detailPath:
        absoluteUrl(posting.detailPath, siteUrl) ?? posting.detailPath,
      sourceUrl: absoluteUrl(posting.sourceUrl, siteUrl),
    })),
  };
}

export async function findWhatMatters(
  rawInput: FindWhatMattersInput,
  dependencies: FindWhatMattersDependencies = {},
): Promise<FindWhatMattersOutput> {
  const input = findWhatMattersInputSchema.parse(rawInput);
  const getItems =
    dependencies.getItems ?? (() => createPublicMapContext().items);
  const siteUrl = dependencies.siteUrl ?? SITE_URL;
  const parsed = parseRequest(
    input.request,
    input.kinds,
    (dependencies.today ?? todayIso)(),
  );
  const layers: PublicMapLayer[] =
    input.kinds ?? (parsed.eventsOnly ? ["event"] : ["job", "event", "place"]);
  const items =
    parsed.window || parsed.topics.length
      ? getItems().filter((item) =>
          eventFits(item, parsed.window, parsed.topics),
        )
      : getItems();

  // Parsing drops the response's own query and layers for the output shape.
  const response = await searchPublicMap(
    {
      query: parsed.query,
      history: [],
      layers,
      limit: input.limit,
      clarified: input.clarified ?? {},
    },
    items,
    dependencies.jev ?? publicSearchJev("public-mcp-find"),
  );

  return findWhatMattersOutputSchema.parse({
    ...response,
    interpretation: [
      response.interpretation,
      parsed.topics.length ? `topics ${parsed.topics.join(", ")}` : null,
      parsed.window
        ? `${parsed.window.label} (${parsed.window.from} to ${parsed.window.to})`
        : null,
    ]
      .filter(Boolean)
      .join("; "),
    request: input.request,
    when: parsed.window,
    topics: parsed.topics,
    results: response.results.map((result) =>
      withAbsoluteUrls(result, siteUrl),
    ),
    boundaries: {
      sourceOwnership:
        "The credited employer or event host controls applications, registration, prices, eligibility, schedules, and decisions. Continue at the source.",
      freshness:
        'Use each result\'s checks. "unknown" means nothing published says; do not present it as known. basis "classified" or "judged" is a model decision, not a quote.',
      privacy:
        "This search is read-only. It does not create a Project, save the request, or publish a person's identity or work.",
    },
  });
}
