import { fundingDeadlinesCalendar } from "@/funding/calendar";
import { listOpenFunding } from "@/funding/catalog";

export const revalidate = 3600;

/** Every open program's deadline or opening day, to subscribe to once. */
export function GET(): Response {
  return new Response(fundingDeadlinesCalendar(listOpenFunding()), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="buffalo-funding-deadlines.ics"',
      "Cache-Control": "public, max-age=3600",
    },
  });
}
