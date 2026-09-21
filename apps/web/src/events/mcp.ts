import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { buildPublishedEventsSnapshot } from "./pipeline";
import {
  buffaloCalendarDate,
  EVENT_SEARCH_DEFAULT_LIMIT,
  EVENT_SEARCH_MAX_LIMIT,
  getPublicEvent,
  isCalendarDate,
  listPublicEventSources,
  searchPublicEvents,
  type EventSearchCatalog,
} from "./search";

import { EVENTS_SOURCE_GENERATED_AT, EVENT_SOURCE_RECORDS } from "@/data/buffalo-events";

const calendarDate = z.string().refine(isCalendarDate, "Use a real YYYY-MM-DD date");
export const searchEventsInputSchema = z.object({
  query: z.string().trim().max(120).optional()
    .describe("Words from the event name, host, venue, event family, or audience."),
  from: calendarDate.optional().describe("Inclusive first date; past dates are clamped to today in Buffalo."),
  through: calendarDate.optional().describe("Inclusive last date."),
  limit: z.number().int().min(1).max(EVENT_SEARCH_MAX_LIMIT).default(EVENT_SEARCH_DEFAULT_LIMIT),
}).strict();

const readOnly = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;

export interface EventMcpOptions {
  readonly catalog?: EventSearchCatalog;
  readonly now?: () => Date;
}

/** Attach public reads to an existing server; no new transport or private access. */
export function registerEventMcpTools(server: McpServer, options: EventMcpOptions = {}) {
  const read = () => {
    const now = options.now?.() ?? new Date();
    const catalog = options.catalog ?? buildPublishedEventsSnapshot(EVENT_SOURCE_RECORDS, {
      generatedAt: EVENTS_SOURCE_GENERATED_AT,
      today: buffaloCalendarDate(now),
    });
    return { catalog, now };
  };
  server.registerTool("search_events", {
    title: "Search Buffalo events",
    description: "Search source-attributed, explicitly dated Buffalo and WNY events. Returns snapshot review dates and organizer links, not live availability. Use non-identifying criteria only.",
    inputSchema: searchEventsInputSchema,
    annotations: readOnly,
  }, (input) => {
    const { catalog, now } = read();
    const result = searchPublicEvents(catalog, input, now);
    return { structuredContent: result, content: [{ type: "text", text: JSON.stringify(result) }] };
  });
  server.registerTool("get_event", {
    title: "Get a Buffalo event",
    description: "Read an event by its stable ID. Returns null when no recorded upcoming occurrence remains. Recheck the organizer before acting.",
    inputSchema: z.object({ id: z.string().trim().min(1).max(200) }).strict(),
    annotations: readOnly,
  }, ({ id }) => {
    const { catalog, now } = read();
    const result = getPublicEvent(catalog, id, now);
    return { structuredContent: result, content: [{ type: "text", text: JSON.stringify(result) }] };
  });
  server.registerTool("list_event_sources", {
    title: "List Buffalo event sources",
    description: "Inspect the reviewed Events snapshot's sources and processing status. Does not perform a live source health check.",
    inputSchema: z.object({}).strict(),
    annotations: readOnly,
  }, () => {
    const { catalog, now } = read();
    const result = listPublicEventSources(catalog, now);
    return { structuredContent: result, content: [{ type: "text", text: JSON.stringify(result) }] };
  });
}
