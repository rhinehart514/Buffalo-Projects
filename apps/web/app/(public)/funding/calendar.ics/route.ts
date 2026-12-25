import { fundingDeadlinesCalendar } from "@/funding/calendar";
import { listOpenFunding } from "@/funding/catalog";
import { calendarResponse } from "@/lib/feeds";
import { FUNDING_CALENDAR_PATH } from "@/lib/pagePaths";
import { logFeedRead } from "@/ops/mcpUsage";

export const dynamic = "force-dynamic";

/** Every open program's deadline or opening day, to subscribe to once. */
export function GET(request: Request): Response {
  logFeedRead(request, FUNDING_CALENDAR_PATH);
  return calendarResponse(fundingDeadlinesCalendar(listOpenFunding()), {
    filename: "buffalo-funding-deadlines",
    // Not held by the CDN, so every read reaches the server and is counted.
    cache: "private, max-age=3600",
  });
}
