import type { listPublishedCohortSessions } from "@/composition/publicCohortSessions";
import { buildCalendarFeed } from "@/events/calendarFeed";
import { readEventContext } from "@/events/readContext";
import { findEventTopic } from "@/events/topics";
import { todayIso } from "@/time/buffaloDate";

export function createCalendarFeedRoute(
  listSessions: typeof listPublishedCohortSessions,
) {
  // Next validates a route's GET signature at build time; an optional
  // request is rejected there even though tsc accepts it.
  return async function GET(request: Request) {
    // ?topic=tech narrows the feed to one event topic. Cohort sessions are
    // Buffalo Projects' own and belong only to the full calendar.
    const topicSlug = new URL(request.url).searchParams.get("topic");
    const topic = topicSlug === null ? null : findEventTopic(topicSlug);
    if (topicSlug !== null && !topic) {
      return new Response("Unknown event topic", {
        status: 404,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }
    const [context, sessions] = await Promise.all([
      readEventContext(),
      topic ? [] : listSessions(),
    ]);
    const events = context.events;
    return new Response(
      buildCalendarFeed(
        [
          ...(topic ? events.filter((event) => topic.matches(event)) : events),
          ...sessions,
        ],
        todayIso(),
        sessions.length
          ? new Date().toISOString()
          : context.snapshot.generatedAt,
        topic?.searchTitle,
      ),
      {
        headers: {
          // Published sessions only; a short CDN window bounds unpublish delay.
          "Cache-Control":
            "public, max-age=60, s-maxage=60, stale-while-revalidate=300",
          "Content-Disposition": `inline; filename="${topic ? `buffalo-${topic.slug}-events` : "buffalo-events"}.ics"`,
          "Content-Type": "text/calendar; charset=utf-8",
        },
      },
    );
  };
}
