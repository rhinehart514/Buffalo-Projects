import { buildCalendarFeed } from "@/events/calendarFeed";
import {
  findHolidayTheme,
  isSeasonalThemeEvent,
  themeWindow,
  type HolidayTheme,
} from "@/events/holidays";
import { readEventContext } from "@/events/readContext";
import { findEventTopic } from "@/events/topics";
import { logFeedRead } from "@/ops/mcpUsage";
import { todayIso } from "@/time/buffaloDate";

// Next validates a route's GET signature at build time; an optional request
// is rejected there even though tsc accepts it.
export async function serveCalendarFeed(request: Request) {
  // ?topic=tech narrows the feed to one event topic, ?holiday=christmas to
  // one holiday roundup in its season.
  logFeedRead(request, "/events/calendar.ics");
  const params = new URL(request.url).searchParams;
  const topicSlug = params.get("topic");
  const holidaySlug = params.get("holiday");
  const topic = topicSlug === null ? null : findEventTopic(topicSlug);
  const holiday = holidaySlug === null ? null : findHolidayTheme(holidaySlug);
  if ((topicSlug !== null && !topic) || (holidaySlug !== null && !holiday)) {
    return new Response(
      topicSlug !== null && !topic ? "Unknown event topic" : "Unknown holiday",
      {
        status: 404,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      },
    );
  }
  const context = await readEventContext();
  const today = todayIso();
  const events = holiday
    ? holidayEvents(holiday, context.events, today)
    : topic
      ? context.events.filter((event) => topic.matches(event))
      : context.events;
  const slug = topic?.slug ?? holiday?.slug ?? null;
  return new Response(
    buildCalendarFeed(
      events,
      today,
      context.snapshot.generatedAt,
      topic?.searchTitle ?? holiday?.searchTitle,
    ),
    {
      headers: {
        // A short CDN window bounds how long a corrected event lingers.
        "Cache-Control":
          "public, max-age=60, s-maxage=60, stale-while-revalidate=300",
        "Content-Disposition": `inline; filename="${slug ? `buffalo-${slug}-events` : "buffalo-events"}.ics"`,
        "Content-Type": "text/calendar; charset=utf-8",
      },
    },
  );
}

/**
 * The roundup's events, each with only the dates that touch the holiday
 * window. A multi-day event stores only its start, so one that began before
 * the window and runs into it keeps that start, as the roundup page counts it.
 */
export function holidayEvents(
  theme: HolidayTheme,
  events: Awaited<ReturnType<typeof readEventContext>>["events"],
  today: string,
) {
  const window = themeWindow(theme, today);
  return events
    .filter((event) => isSeasonalThemeEvent(theme, event, today))
    .map((event) => ({
      ...event,
      occurrenceDates: event.occurrenceDates.filter(
        (date) =>
          date <= window.end &&
          (date >= window.start ||
            (event.rangeEndDate !== null &&
              event.rangeEndDate >= window.start)),
      ),
    }))
    .filter((event) => event.occurrenceDates.length > 0);
}
