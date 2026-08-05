import { buildCalendarFeed } from "../_components/calendar-feed";
import { todayIso } from "../_components/shared";

import { ROOMS } from "@/data/buffalo-events";

export const dynamic = "force-dynamic";

export function GET() {
  return new Response(buildCalendarFeed(ROOMS, todayIso()), {
    headers: {
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "Content-Disposition": 'inline; filename="buffalo-projects.ics"',
      "Content-Type": "text/calendar; charset=utf-8",
    },
  });
}
