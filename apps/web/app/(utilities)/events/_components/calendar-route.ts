import { buildCalendarFeed } from "./calendar-feed";

import type { listPublishedCohortSessions } from "@/composition/publicCohortSessions";
import { getEventsSnapshot, getPublicEvents } from "@/events/publicIndex";
import { todayIso } from "@/time/buffaloDate";

export function createCalendarFeedRoute(
  listSessions: typeof listPublishedCohortSessions,
) {
  return async function GET() {
    const sessions = await listSessions();
    return new Response(
      buildCalendarFeed(
        [...getPublicEvents(), ...sessions],
        todayIso(),
        sessions.length
          ? new Date().toISOString()
          : getEventsSnapshot().generatedAt,
      ),
      {
        headers: {
          // Published sessions only; a short CDN window bounds unpublish delay.
          "Cache-Control":
            "public, max-age=60, s-maxage=60, stale-while-revalidate=300",
          "Content-Disposition": 'inline; filename="buffalo-events.ics"',
          "Content-Type": "text/calendar; charset=utf-8",
        },
      },
    );
  };
}
