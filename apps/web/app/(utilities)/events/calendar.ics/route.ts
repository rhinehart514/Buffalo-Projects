import { buildCalendarFeed } from "../_components/calendar-feed";
import { todayIso } from "../_components/shared";

import { EVENTS_SNAPSHOT, PUBLIC_EVENTS } from "@/events/publicIndex";

export const dynamic = "force-dynamic";

export function GET() {
  return new Response(
    buildCalendarFeed(PUBLIC_EVENTS, todayIso(), EVENTS_SNAPSHOT.generatedAt),
    {
      headers: {
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        "Content-Disposition": 'inline; filename="buffalo-events.ics"',
        "Content-Type": "text/calendar; charset=utf-8",
      },
    },
  );
}
