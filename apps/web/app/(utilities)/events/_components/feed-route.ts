import { eventsFeedItems, eventsFeedMeta } from "@/events/feed";
import { readEventContext } from "@/events/readContext";
import { findEventTopic } from "@/events/topics";
import { feedResponse } from "@/lib/feeds";
import { logFeedRead } from "@/ops/mcpUsage";

/** ?topic=startups narrows the feed to one event topic, as the calendar does. */
export async function serveEventsFeed(
  request: Request,
  format: "json" | "xml",
): Promise<Response> {
  logFeedRead(request, `/events/feed.${format}`);
  const slug = new URL(request.url).searchParams.get("topic");
  const topic = slug === null ? null : findEventTopic(slug);
  if (slug !== null && !topic) {
    return new Response("Unknown event topic", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  const context = await readEventContext();
  const events = topic
    ? context.events.filter((event) => topic.matches(event))
    : context.events;
  return feedResponse(
    format,
    eventsFeedMeta(topic),
    eventsFeedItems(events, context.today),
  );
}
