import { buildCalendarFeed } from "../_components/calendar-feed";
import { todayIso } from "../_components/shared";

import { listPublishedCohortSessions } from "@/cohorts/sessions";
import { EVENTS_SNAPSHOT, PUBLIC_EVENTS } from "@/events/publicIndex";

export const dynamic = "force-dynamic";

export async function GET() {
  const sessions = await listPublishedCohortSessions();
  return new Response(
    buildCalendarFeed(
      [...PUBLIC_EVENTS, ...sessions],
      todayIso(),
      sessions.length ? new Date().toISOString() : EVENTS_SNAPSHOT.generatedAt,
    ),
    {
      headers: {
        "Cache-Control": "public, max-age=60, must-revalidate",
        "Content-Disposition": 'inline; filename="buffalo-events.ics"',
        "Content-Type": "text/calendar; charset=utf-8",
      },
    },
  );
}
