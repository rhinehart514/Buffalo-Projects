import { EVENT_TOPIC_SLUGS, searchEventsMcpInputSchema } from "@buffalo/schema";

const shape = searchEventsMcpInputSchema.shape;

/** What a parameter of search_events says about itself, for the docs table. */
function described(name: keyof typeof shape): string {
  return shape[name].description ?? "";
}

/**
 * GET /api/events query parameters, read from search_events' own input schema
 * so /developers and the MCP tool describe one contract.
 */
export const EVENTS_PARAMETERS: readonly { name: string; values: string }[] = [
  { name: "q", values: `${described("query")} Alias: query.` },
  {
    name: "topic",
    values: `${EVENT_TOPIC_SLUGS.join(", ")}. Repeat it or separate with commas for any of several.`,
  },
  { name: "from", values: `YYYY-MM-DD. ${described("from")}` },
  { name: "to", values: `YYYY-MM-DD. ${described("to")}` },
  { name: "host", values: described("host") },
  { name: "venue", values: described("venue") },
  { name: "type", values: described("type") },
  { name: "picks", values: described("picks") },
  { name: "newSince", values: `An ISO date or time. ${described("newSince")}` },
  { name: "detail", values: described("detail") },
  { name: "limit", values: described("limit") },
  { name: "offset", values: described("offset") },
  {
    name: "via",
    values:
      "Optional: where you found this link, such as claude or a site name. Only counted.",
  },
];
