import { buildWeeklyNightCalendar } from "@/incubator/weeklyNightCalendar";

export function GET() {
  return new Response(buildWeeklyNightCalendar(), {
    headers: {
      "Cache-Control": "public, max-age=3600",
      "Content-Disposition":
        'attachment; filename="buffalo-projects-tuesday-nights.ics"',
      "Content-Type": "text/calendar; charset=utf-8",
    },
  });
}
