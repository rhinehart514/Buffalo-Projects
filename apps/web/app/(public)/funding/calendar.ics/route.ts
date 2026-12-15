import { fundingDeadlinesCalendar } from "@/funding/calendar";
import { listOpenFunding } from "@/funding/catalog";
import { FUNDING_CALENDAR_PATH } from "@/funding/feed";
import { logFeedRead } from "@/ops/mcpUsage";

export const dynamic = "force-dynamic";

/** Every open program's deadline or opening day, to subscribe to once. */
export function GET(request: Request): Response {
  logFeedRead(request, FUNDING_CALENDAR_PATH);
  return new Response(fundingDeadlinesCalendar(listOpenFunding()), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="buffalo-funding-deadlines.ics"',
      "Cache-Control": "private, max-age=3600",
    },
  });
}
