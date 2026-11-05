import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  registerVisionMcpTool,
  VISION_MCP_INSTRUCTION,
} from "@/buildSeason/mcp";
import { EventFeedSchema, EVENT_FEEDS } from "@/events/feeds";
import {
  EventsSnapshotCoverageSchema,
  PublishedEventSchema,
  type PublishedEvent,
  type PublishedEventsSnapshot,
} from "@/events/schema";
import { searchEvents } from "@/events/search";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/publicPages";
import { SourceLedgerRunSchema } from "@/publicData/sourceLedger";

export const EVENT_SEARCH_DEFAULT_LIMIT = 10;
export const EVENT_SEARCH_MAX_LIMIT = 50;

const isoDate = z.iso.date();

export const searchEventsMcpInputSchema = z
  .object({
    query: z
      .string()
      .max(120)
      .optional()
      .describe(
        "Words from an event name, type, host, venue, audience, or place. Every word must match.",
      ),
    from: isoDate
      .optional()
      .describe("Earliest occurrence date, inclusive. Defaults to today."),
    to: isoDate.optional().describe("Latest occurrence date, inclusive."),
    host: z
      .string()
      .max(120)
      .optional()
      .describe("Organizer, host, or event series text, such as 43North."),
    type: z
      .string()
      .max(80)
      .optional()
      .describe("Event type text, such as meetup, workshop, or hackathon."),
    offset: z.number().int().min(0).max(1000).default(0),
    limit: z
      .number()
      .int()
      .min(1)
      .max(EVENT_SEARCH_MAX_LIMIT)
      .default(EVENT_SEARCH_DEFAULT_LIMIT),
  })
  .strict()
  .refine((input) => !input.from || !input.to || input.from <= input.to, {
    message: "to must be on or after from",
    path: ["to"],
  });

const getEventMcpInputSchema = z
  .object({ id: z.string().min(1).max(200) })
  .strict();

/** A published event plus the two facts an agent needs to act on it. */
export const AgentEventSchema = PublishedEventSchema.safeExtend({
  detailUrl: z.url().describe("Buffalo Projects page for the event."),
  nextDate: isoDate
    .nullable()
    .describe("Next occurrence on or after the searched start date."),
});

export type AgentEvent = z.infer<typeof AgentEventSchema>;

const eventsGuidanceSchema = z.object({
  organizerAuthority: z.string(),
  programming: z.string(),
  privacy: z.string(),
});

export const searchEventsMcpOutputSchema = z.object({
  events: z.array(AgentEventSchema),
  pagination: z.object({
    offset: z.number().int().min(0),
    limit: z.number().int().min(1),
    nextOffset: z.number().int().min(0).nullable(),
    totalMatching: z.number().int().min(0),
  }),
  coverage: z.object({
    generatedAt: z.iso.datetime(),
    publishedEventCount: z.number().int().min(0),
    from: isoDate,
    to: isoDate.nullable(),
  }),
  guidance: eventsGuidanceSchema,
});

export const getEventMcpOutputSchema = z.object({
  event: AgentEventSchema.nullable(),
  guidance: eventsGuidanceSchema,
});

export const listEventSourcesMcpOutputSchema = z.object({
  checkedAt: z.iso.datetime(),
  coverage: EventsSnapshotCoverageSchema,
  sources: z.array(SourceLedgerRunSchema),
  feeds: z.array(
    EventFeedSchema.pick({
      id: true,
      organization: true,
      format: true,
      url: true,
    }),
  ),
});

export interface EventsMcpServerOptions {
  snapshot?: PublishedEventsSnapshot;
  today?: () => string;
}

function utcToday(): string {
  return new Date().toISOString().slice(0, 10);
}

function eventsGuidance(): z.infer<typeof eventsGuidanceSchema> {
  return {
    organizerAuthority:
      "The credited organizer remains authoritative. Confirm time, place, cost, and registration at sourceUrl before relying on an event.",
    programming:
      "Listed events are independently organized, not Buffalo Projects programming. This tool never registers anyone or confirms attendance.",
    privacy:
      "Search with event criteria only. Do not send names, contact details, or other personal information.",
  };
}

function toAgentEvent(
  event: PublishedEvent,
  nextDate: string | null,
): AgentEvent {
  return {
    ...event,
    detailUrl: `${SITE_URL}/events/${event.id}`,
    nextDate,
  };
}

function jsonResult<T extends object>(result: T) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
    structuredContent: result,
  };
}

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;

export function createEventsMcpServer(
  options: EventsMcpServerOptions = {},
): McpServer {
  const server = new McpServer(
    { name: "buffalo-events", version: "0.1.0" },
    {
      instructions: [
        "Use Buffalo Events to find independently organized Buffalo and Western New York events from public sources.",
        "Every event matches the JSON Schema at https://buffaloprojects.com/schemas/event.json.",
        "Present the organizer, date wording (dateOrCadence), checkedAt, and sourceUrl with every recommendation, and send people to the organizer to confirm details or register.",
        "Never imply that Buffalo Projects runs, endorses, or confirmed an event, or registered anyone.",
        VISION_MCP_INSTRUCTION,
      ].join("\n"),
    },
  );
  registerEventsMcpTools(server, options);
  registerVisionMcpTool(server, { today: options.today });
  return server;
}

/** Register the same read tools on either the public or Events-only server. */
export function registerEventsMcpTools(
  server: McpServer,
  options: EventsMcpServerOptions = {},
): void {
  const readSnapshot = async () =>
    options.snapshot ??
    (await (await import("./readContext")).readEventContext()).snapshot;
  const today = options.today ?? utcToday;

  server.registerTool(
    "search_events",
    {
      title: "Search Buffalo and Western New York events",
      description:
        "Search the free Buffalo Projects index of upcoming, source-backed Western New York events by words, date range, host, or type. Returns upcoming events soonest first unless a date range is given.",
      inputSchema: searchEventsMcpInputSchema,
      outputSchema: searchEventsMcpOutputSchema,
      annotations: READ_ONLY,
    },
    async (input) => {
      const snapshot = await readSnapshot();
      const from = input.from ?? today();
      const to = input.to ?? null;
      const result = searchEvents(snapshot.events, {
        text: input.query?.trim() || null,
        from,
        to,
        host: input.host?.trim() || null,
        type: input.type?.trim() || null,
        offset: input.offset,
        limit: input.limit,
      });
      return jsonResult(
        searchEventsMcpOutputSchema.parse({
          events: result.matches.map((match) =>
            toAgentEvent(match.event, match.nextDate),
          ),
          pagination: {
            offset: input.offset,
            limit: input.limit,
            nextOffset: result.nextOffset,
            totalMatching: result.totalMatching,
          },
          coverage: {
            generatedAt: snapshot.generatedAt,
            publishedEventCount: snapshot.events.length,
            from,
            to,
          },
          guidance: eventsGuidance(),
        }),
      );
    },
  );

  server.registerTool(
    "get_event",
    {
      title: "Get a Buffalo event",
      description:
        "Load one published event by an ID returned from search_events or a buffaloprojects.com/events/{id} URL.",
      inputSchema: getEventMcpInputSchema,
      outputSchema: getEventMcpOutputSchema,
      annotations: READ_ONLY,
    },
    async ({ id }) => {
      const snapshot = await readSnapshot();
      const event = snapshot.events.find((candidate) => candidate.id === id);
      const result = getEventMcpOutputSchema.parse({
        event: event
          ? toAgentEvent(
              event,
              event.occurrenceDates.find((date) => date >= today()) ?? null,
            )
          : null,
        guidance: eventsGuidance(),
      });
      return event
        ? jsonResult(result)
        : {
            content: [
              {
                type: "text" as const,
                text: "No published event matched that ID.",
              },
            ],
            structuredContent: result,
          };
    },
  );

  server.registerTool(
    "list_event_sources",
    {
      title: "List Buffalo Events sources",
      description:
        "List source health, check times, and published event counts for the current Events snapshot, plus the calendar feeds and pages Buffalo Projects reads.",
      inputSchema: z.object({}).strict(),
      outputSchema: listEventSourcesMcpOutputSchema,
      annotations: READ_ONLY,
    },
    async () => {
      const snapshot = await readSnapshot();
      return jsonResult(
        listEventSourcesMcpOutputSchema.parse({
          checkedAt: snapshot.generatedAt,
          coverage: snapshot.coverage,
          sources: snapshot.sourceRuns,
          feeds: EVENT_FEEDS,
        }),
      );
    },
  );
}
