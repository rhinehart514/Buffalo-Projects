import { createEventsMcpServer } from "@/services/eventsMcpService";
import { createPublicDataMcpRoute } from "@/services/publicDataMcpRoute";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const route = createPublicDataMcpRoute({
  path: "/api/events/mcp",
  rateLimitScope: "events-mcp",
  name: "Buffalo Events MCP",
  description:
    "Free, read-only agent access to independently organized, source-backed Buffalo and Western New York events.",
  privacy:
    "Send event search criteria only. Buffalo Events does not accept names, contact details, or registrations.",
  tools: ["search_events", "get_event", "list_event_sources"],
  createServer: () => createEventsMcpServer(),
});

export const GET = route.GET;
export const OPTIONS = route.OPTIONS;
export const POST = route.POST;
