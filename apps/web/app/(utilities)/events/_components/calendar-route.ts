import { buildCalendarFeed } from "./calendar-feed";

import type { listPublishedCohortSessions } from "@/composition/publicCohortSessions";
import { getEventsSnapshot, getPublicEvents } from "@/events/publicIndex";
import { syncLiveEvents } from "@/events/syncLiveEvents";
import { findEventTopic } from "@/events/topics";
import { todayIso } from "@/time/buffaloDate";

export function createCalendarFeedRoute(
  listSessions: typeof listPublishedCohortSessions,
) {
  return async function GET(request?: Request) {
    await syncLiveEvents();
    // ?topic=tech narrows the feed to one event topic. Cohort sessions are
    // Buffalo Projects' own and belong only to the full calendar.
    const topicSlug = request
      ? new URL(request.url).searchParams.get("topic")
      : null;
    const topic = topicSlug === null ? null : findEventTopic(topicSlug);
    if (topicSlug !== null && !topic) {
      return new Response("Unknown event topic", {
        status: 404,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }
    const sessions = topic ? [] : await listSessions();
    const events = getPublicEvents();
    return new Response(
      buildCalendarFeed(
        [
          ...(topic ? events.filter((event) => topic.matches(event)) : events),
          ...sessions,
        ],
        todayIso(),
        sessions.length
          ? new Date().toISOString()
          : getEventsSnapshot().generatedAt,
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
