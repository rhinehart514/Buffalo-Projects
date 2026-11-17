import type { PublicDataMcpRouteOptions } from "@/composition/publicDataMcpRoute";
import { createEventsMcpServer } from "@/events/mcp";

export const eventsMcpRouteOptions = {
  path: "/api/events/mcp",
  rateLimitScope: "events-mcp",
  name: "Buffalo Events MCP",
  description:
    "Free, read-only agent access to independently organized, source-backed Buffalo and Western New York events.",
  privacy:
    "Send event search criteria only. Buffalo Events does not accept names, contact details, or registrations.",
  tools: [
    "search_events",
    "get_event",
    "get_event_history",
    "list_event_sources",
    "get_buffalo_projects_vision",
  ],
  createServer: () => createEventsMcpServer(),
} satisfies PublicDataMcpRouteOptions;
