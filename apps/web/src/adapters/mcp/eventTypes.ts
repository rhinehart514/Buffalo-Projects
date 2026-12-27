import { z } from "zod";

import { FUNDING_KINDS } from "@/funding/contracts";
import { markOf } from "@/lib/markOf";
import { openingSchema } from "@/openings/contracts";
import type { ScoutNews } from "@/scout/news";
import { newsDataSchemas, type NewsTopic } from "@/week/news";
import { NoSuchSearch, type News, type NewsQuery } from "@/week/newsReader";

/**
 * What can wake an agent, and how one kind of it is read. The same read
 * answers a poll and fills a call to the agent's own address, so the two can't
 * tell different things.
 */

export interface EventPage {
  readonly events: readonly {
    readonly eventId: string;
    readonly name: string;
    readonly timestamp: string;
    readonly data: object;
  }[];
  readonly cursor: string;
  /** Something may have been skipped: the cursor was too old or unreadable. */
  readonly truncated: boolean;
  readonly hasMore: boolean;
}

export interface EventQuery {
  readonly cursor: string | null;
  readonly limit: number;
  readonly maxAgeMs?: number | undefined;
}

export type ReadNews = (query: NewsQuery) => Promise<News>;
/** Null when this key reaches no scout by that project. */
export type ReadScoutNews = (
  query: EventQuery & { readonly projectId: string },
) => Promise<ScoutNews | null>;

/** What one key may be told, and where it is read from. */
export interface EventReads {
  readonly mayRead: boolean;
  /** Whether the week's events are open: new matches, saved things, funding. */
  readonly week: boolean;
  /** Whether a project's scout is open to this person. */
  readonly scout: boolean;
  readonly readNews: ReadNews;
  readonly readScout: ReadScoutNews;
}

/** Its arguments name something this key can't reach. */
export class NoSuchThing extends Error {
  override name = "NoSuchThing";
}

type Arguments = Readonly<Record<string, z.infer<ReturnType<typeof z.json>>>>;
type ReadEvents = (reads: EventReads, query: EventQuery) => Promise<EventPage>;

interface EventType {
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly inputSchema: object;
  readonly payloadSchema: object;
  readonly open: (reads: EventReads) => boolean;
  /** The arguments, read into what to ask for; or why they can't be. */
  readonly ask: (
    given: Arguments,
  ) => { readonly read: ReadEvents } | { readonly invalid: string };
}

/** Events one answer holds. */
export const EVENTS_PAGE = 20;

function eventType<Input>(type: {
  name: string;
  title: string;
  description: string;
  input: z.ZodType<Input>;
  payload: z.ZodType;
  open: EventType["open"];
  read: (
    reads: EventReads,
    query: EventQuery,
    input: Input,
  ) => Promise<EventPage>;
}): EventType {
  const { input, payload, read, ...rest } = type;
  return {
    ...rest,
    inputSchema: z.toJSONSchema(input, { io: "input" }),
    payloadSchema: z.toJSONSchema(payload),
    ask: (given) => {
      const args = input.safeParse(given);
      return args.success
        ? { read: (reads, query) => read(reads, query, args.data) }
        : { invalid: z.prettifyError(args.error) };
    },
  };
}

/** One of the week's topics: what is new for the person, not for a project. */
const weekEvent = (
  topic: NewsTopic,
  input: z.ZodType<Partial<NewsQuery>>,
  words: Pick<EventType, "name" | "title" | "description">,
) =>
  eventType({
    ...words,
    input,
    payload: newsDataSchemas[topic],
    open: ({ week }) => week,
    read: async ({ readNews }, query, args) => {
      try {
        const news = await readNews({ ...query, ...args, topics: [topic] });
        return {
          events: news.news.map(({ id, at, data }) => ({
            eventId: id,
            name: words.name,
            timestamp: at,
            data,
          })),
          cursor: news.cursor,
          truncated: news.missed,
          hasMore: news.more,
        };
      } catch (cause) {
        if (cause instanceof NoSuchSearch) {
          throw new NoSuchThing(
            "Your person has no saved search with that id. buffalo.week lists them.",
          );
        }
        throw cause;
      }
    },
  });

const SCOUT = "buffalo.scout";

export const EVENT_TYPES: readonly EventType[] = [
  weekEvent(
    "match",
    z.object({
      search: z
        .string()
        .min(1)
        .max(128)
        .describe(
          "One saved search: searches[].id from buffalo.week. Leave it out for all of them.",
        )
        .optional(),
    }),
    {
      name: "buffalo.match",
      title: "A new job or event for a saved search",
      description:
        "A job or event was first published on Buffalo Projects and matches a search your person saved. The jobs and events list is refreshed about once a day. Link its url and name its sourceUrl.",
    },
  ),
  weekEvent("saved", z.object({}), {
    name: "buffalo.saved",
    title: "Something they saved changed or came down",
    description:
      "Something your person saved (a job, event, funding program, place, step, class or public bid) now reads differently at its source (change: changed, with changed naming what) or has closed or is no longer listed (change: gone). One we can't check right now is never sent.",
  }),
  weekEvent(
    "funding",
    z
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
      .transform((funding) => ({ funding })),
    {
      name: "buffalo.funding",
      title: "A funding program is open",
      description:
        "A funding program takes applications now and didn't when you last asked: we listed it for the first time, or its opening day came. Narrow it with query, kind or noEquity.",
    },
  ),
  eventType({
    name: SCOUT,
    title: "Something new fits a project",
    description:
      "Funding, a place to sell, an event or a public agency's past purchase newly fits what a project's people asked to look for. Tell your person what it is, why it fits (facts), when it closes and its sourceUrl, and ask whether they want it. Never say they qualify or will get it. A purchase already happened: it says who buys such things, not that they are buying now. After they ask, keep what came back with the buffalo.scout tool.",
    input: z.object({
      project: z
        .string()
        .min(1)
        .max(128)
        .describe(
          "The project: projects[].project.id from buffalo.project. Say what to look for first, with the buffalo.scout tool.",
        ),
    }),
    payload: openingSchema.extend({ projectId: z.string() }),
    open: ({ scout }) => scout,
    read: async ({ readScout }, query, { project }) => {
      const news = await readScout({ ...query, projectId: project });
      if (!news) {
        throw new NoSuchThing(
          "That project isn't looking for anything yet, or this key can't reach it. Say what to look for with the buffalo.scout tool.",
        );
      }
      return {
        events: news.told.map(({ mark, ...data }) => ({
          eventId: `scout_${markOf(16, project, mark)}`,
          name: SCOUT,
          timestamp: new Date().toISOString(),
          data: { ...data, projectId: project },
        })),
        cursor: news.cursor,
        truncated: news.missed,
        hasMore: news.more,
      };
    },
  }),
];

/** One this key can be told about, by its name. */
export const eventNamed = (name: string, reads: EventReads) =>
  EVENT_TYPES.find((type) => type.name === name && type.open(reads));

/** Whether anything here is open to this key's person. */
export const anyEventOpen = ({ week, scout }: EventReads) => week || scout;
