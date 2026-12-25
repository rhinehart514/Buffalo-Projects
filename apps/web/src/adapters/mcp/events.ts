import { z } from "zod";

import type { Message, ModernAnswer } from "./modernMessage";

import { FUNDING_KINDS } from "@/funding/contracts";
import { newsDataSchemas, type NewsTopic } from "@/week/news";
import { NoSuchSearch, type News, type NewsQuery } from "@/week/newsReader";

/**
 * MCP Events (the `io.modelcontextprotocol/events` extension), polling only.
 * The agent keeps its own cursor, so no subscription is stored: it stops by
 * not asking, and a revoked key is refused before any of this runs.
 */
export const EVENTS_EXTENSION = "io.modelcontextprotocol/events";

/** The jobs and events lists are refreshed daily; half an hour is plenty. */
const NEXT_POLL_MS = 30 * 60 * 1000;

const NOT_FOUND = -32023;
const FORBIDDEN = -32024;
const UNSUPPORTED = -32026;
const INVALID_PARAMS = -32602;
const INTERNAL_ERROR = -32603;

interface EventType {
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly topic: NewsTopic;
  /** Its arguments, read as what to ask the news for. */
  readonly input: z.ZodType<Partial<NewsQuery>>;
}

const matchInput = z.object({
  search: z
    .string()
    .min(1)
    .max(128)
    .describe(
      "One saved search: searches[].id from buffalo.week. Leave it out for all of them.",
    )
    .optional(),
});
const savedInput = z.object({});
const fundingInput = z
  .object({
    query: z
      .string()
      .max(200)
      .describe("Every word must be on the program's listing.")
      .optional(),
    kind: z.enum(FUNDING_KINDS).optional(),
    noEquity: z
      .boolean()
      .describe("Only programs whose page says no equity is taken.")
      .optional(),
  })
  .transform((funding) => ({ funding }));

const EVENT_TYPES: readonly EventType[] = [
  {
    name: "buffalo.match",
    title: "A new job or event for a saved search",
    description:
      "A job or event was first published on Buffalo Projects and matches a search your person saved. The jobs and events list is refreshed about once a day. Link its url and name its sourceUrl.",
    topic: "match",
    input: matchInput,
  },
  {
    name: "buffalo.saved",
    title: "Something they saved changed or came down",
    description:
      "A job, event or funding program your person saved now reads differently at its source (change: changed, with changed naming what) or is no longer listed there (change: gone). One we can't check right now is never sent.",
    topic: "saved",
    input: savedInput,
  },
  {
    name: "buffalo.funding",
    title: "A funding program is open",
    description:
      "A funding program takes applications now and didn't when you last asked: we listed it for the first time, or its opening day came. Narrow it with query, kind or noEquity.",
    topic: "funding",
    input: fundingInput,
  },
];

export type ReadNews = (query: NewsQuery) => Promise<News>;

const error = (
  code: number,
  message: string,
  data?: Record<string, string>,
): ModernAnswer => ({ error: { code, message, data } });

const pollSchema = z.object({
  name: z.string(),
  arguments: z.record(z.string(), z.unknown()).optional(),
  cursor: z.string().nullish(),
  maxAgeMs: z.number().int().min(0).optional(),
  maxEvents: z.number().int().min(1).optional(),
});

function listEvents(): ModernAnswer {
  return {
    result: {
      events: EVENT_TYPES.map(({ name, title, description, topic, input }) => ({
        name,
        title,
        description,
        delivery: ["poll"],
        inputSchema: z.toJSONSchema(input, { io: "input" }),
        payloadSchema: z.toJSONSchema(newsDataSchemas[topic]),
      })),
    },
  };
}

async function pollEvents(
  params: Message["params"],
  readNews: ReadNews,
): Promise<ModernAnswer> {
  const poll = pollSchema.safeParse(params);
  if (!poll.success) {
    return error(INVALID_PARAMS, z.prettifyError(poll.error));
  }
  const { name, cursor, maxAgeMs, maxEvents } = poll.data;
  const type = EVENT_TYPES.find((event) => event.name === name);
  if (!type) {
    return error(NOT_FOUND, `No event is called ${name}`, { kind: "event" });
  }
  const args = type.input.safeParse(poll.data.arguments ?? {});
  if (!args.success) {
    return error(INVALID_PARAMS, z.prettifyError(args.error));
  }
  let news: News;
  try {
    news = await readNews({
      ...args.data,
      topics: [type.topic],
      cursor: cursor ?? null,
      limit: maxEvents,
      maxAgeMs,
    });
  } catch (cause) {
    if (cause instanceof NoSuchSearch) {
      return error(
        NOT_FOUND,
        "Your person has no saved search with that id. buffalo.week lists them.",
      );
    }
    console.error(
      "[mcp-events] poll failed",
      cause instanceof Error ? cause.name : "UnknownError",
    );
    return error(
      INTERNAL_ERROR,
      "Couldn't read what is new. Ask again with the same cursor.",
    );
  }
  return {
    result: {
      events: news.news.map(({ id, at, data }) => ({
        eventId: id,
        name,
        timestamp: at,
        data,
      })),
      cursor: news.cursor,
      truncated: news.missed,
      hasMore: news.more,
      nextPollMs: NEXT_POLL_MS,
    },
  };
}

/** Methods about one event, whose name the `Mcp-Name` header repeats. */
export const NAMED_EVENT_METHODS: readonly string[] = [
  "events/poll",
  "events/subscribe",
  "events/unsubscribe",
  "events/stream",
];

/** The answer to an `events/*` request, or null for a method that isn't one. */
export async function answerEvents(
  method: string,
  params: Message["params"],
  { mayRead, readNews }: { mayRead: boolean; readNews: ReadNews },
): Promise<ModernAnswer | null> {
  switch (method) {
    case "events/list":
      return listEvents();
    case "events/poll":
      return mayRead
        ? pollEvents(params, readNews)
        : error(FORBIDDEN, "This key may not read");
    case "events/subscribe":
    case "events/unsubscribe":
      return error(UNSUPPORTED, "Events here are polled: use events/poll", {
        feature: "deliveryMode",
        value: "webhook",
      });
    case "events/stream":
      return error(UNSUPPORTED, "Events here are polled: use events/poll", {
        feature: "deliveryMode",
        value: "push",
      });
    default:
      return null;
  }
}
