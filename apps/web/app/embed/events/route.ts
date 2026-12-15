import {
  openWidgetResponse,
  renderEventsWidget,
  renderWidgetNotFound,
  widgetRows,
  widgetVia,
} from "@/embeds/openWidgets";
import { readEventContext } from "@/events/readContext";
import { findEventTopic } from "@/events/topics";

export const dynamic = "force-dynamic";

/** Upcoming events for one topic (default startups) as a widget any site may frame. */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const slug = url.searchParams.get("topic") ?? "startups";
  const topic = slug === "all" ? null : findEventTopic(slug);
  if (slug !== "all" && !topic) {
    return openWidgetResponse(
      renderWidgetNotFound("Unknown event topic."),
      404,
    );
  }
  const context = await readEventContext();
  return openWidgetResponse(
    renderEventsWidget({
      today: context.today,
      via: widgetVia(url),
      rows: widgetRows(url),
      topic,
      events: context.events,
    }),
  );
}
