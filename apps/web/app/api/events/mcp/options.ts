import { createEventsMcpServer } from "@/services/eventsMcpService";
import type { PublicDataMcpRouteOptions } from "@/services/publicDataMcpRoute";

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
    "list_event_sources",
    "get_buffalo_projects_vision",
  ],
  createServer: () => createEventsMcpServer(),
} satisfies PublicDataMcpRouteOptions;
